from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user, get_membership
from app.db.session import get_db
from app.models.project import Board, Project
from app.models.task import Comment, Priority, Task, TaskAssignee, TaskLabel
from app.models.user import User
from app.schemas.common import MessageOut
from app.schemas.task import (
    CommentCreate,
    CommentOut,
    TaskCreate,
    TaskMove,
    TaskOut,
    TaskUpdate,
)
from app.services.task_service import (
    create_task,
    load_task,
    move_task,
    serialize_task,
    update_task,
    workspace_member_user_ids,
)

router = APIRouter(tags=["tasks"])


def _project_and_board(db: Session, workspace_id: UUID, project_id: UUID) -> tuple[Project, Board]:
    project = (
        db.query(Project)
        .filter(Project.id == project_id, Project.workspace_id == workspace_id)
        .first()
    )
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    board = db.query(Board).filter(Board.project_id == project_id).order_by(Board.created_at).first()
    if not board:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")
    return project, board


@router.get(
    "/workspaces/{workspace_id}/projects/{project_id}/tasks",
    response_model=list[TaskOut],
)
def list_tasks(
    workspace_id: UUID,
    project_id: UUID,
    column_id: UUID | None = None,
    priority: Priority | None = None,
    assignee_id: UUID | None = None,
    label_id: UUID | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict]:
    get_membership(db, workspace_id, current_user.id)
    _project_and_board(db, workspace_id, project_id)
    q = (
        db.query(Task)
        .options(
            joinedload(Task.assignees).joinedload(TaskAssignee.user),
            joinedload(Task.label_links).joinedload(TaskLabel.label),
        )
        .filter(Task.project_id == project_id, Task.parent_id.is_(None))
    )
    if column_id:
        q = q.filter(Task.column_id == column_id)
    if priority:
        q = q.filter(Task.priority == priority)
    if assignee_id:
        q = q.filter(Task.assignees.any(TaskAssignee.user_id == assignee_id))
    if label_id:
        q = q.filter(Task.label_links.any(TaskLabel.label_id == label_id))
    tasks = q.order_by(Task.position).all()
    return [serialize_task(t) for t in tasks]


@router.post(
    "/workspaces/{workspace_id}/projects/{project_id}/tasks",
    response_model=TaskOut,
    status_code=status.HTTP_201_CREATED,
)
def create_task_route(
    workspace_id: UUID,
    project_id: UUID,
    payload: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    get_membership(db, workspace_id, current_user.id)
    project, board = _project_and_board(db, workspace_id, project_id)
    member_ids = workspace_member_user_ids(db, workspace_id)
    task = create_task(db, project, board.id, payload, member_ids)
    return serialize_task(task)


@router.get(
    "/workspaces/{workspace_id}/projects/{project_id}/tasks/{task_id}",
    response_model=TaskOut,
)
def get_task(
    workspace_id: UUID,
    project_id: UUID,
    task_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    get_membership(db, workspace_id, current_user.id)
    _project_and_board(db, workspace_id, project_id)
    task = load_task(db, task_id)
    if not task or task.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return serialize_task(task)


@router.patch(
    "/workspaces/{workspace_id}/projects/{project_id}/tasks/{task_id}",
    response_model=TaskOut,
)
def update_task_route(
    workspace_id: UUID,
    project_id: UUID,
    task_id: UUID,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    get_membership(db, workspace_id, current_user.id)
    _project_and_board(db, workspace_id, project_id)
    task = load_task(db, task_id)
    if not task or task.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    member_ids = workspace_member_user_ids(db, workspace_id)
    updated = update_task(db, task, payload, member_ids)
    return serialize_task(updated)


@router.patch(
    "/workspaces/{workspace_id}/projects/{project_id}/tasks/{task_id}/move",
    response_model=TaskOut,
)
def move_task_route(
    workspace_id: UUID,
    project_id: UUID,
    task_id: UUID,
    payload: TaskMove,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    get_membership(db, workspace_id, current_user.id)
    _project_and_board(db, workspace_id, project_id)
    task = load_task(db, task_id)
    if not task or task.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    updated = move_task(db, task, payload)
    return serialize_task(updated)


@router.delete(
    "/workspaces/{workspace_id}/projects/{project_id}/tasks/{task_id}",
    response_model=MessageOut,
)
def delete_task(
    workspace_id: UUID,
    project_id: UUID,
    task_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageOut:
    get_membership(db, workspace_id, current_user.id)
    _project_and_board(db, workspace_id, project_id)
    task = db.get(Task, task_id)
    if not task or task.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    column_id = task.column_id
    db.delete(task)
    db.commit()
    remaining = db.query(Task).filter(Task.column_id == column_id).order_by(Task.position).all()
    for i, t in enumerate(remaining):
        t.position = i
        db.add(t)
    db.commit()
    return MessageOut(message="Task deleted")


@router.get(
    "/workspaces/{workspace_id}/projects/{project_id}/tasks/{task_id}/comments",
    response_model=list[CommentOut],
)
def list_comments(
    workspace_id: UUID,
    project_id: UUID,
    task_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Comment]:
    get_membership(db, workspace_id, current_user.id)
    task = db.get(Task, task_id)
    if not task or task.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return (
        db.query(Comment)
        .options(joinedload(Comment.author))
        .filter(Comment.task_id == task_id)
        .order_by(Comment.created_at)
        .all()
    )


@router.post(
    "/workspaces/{workspace_id}/projects/{project_id}/tasks/{task_id}/comments",
    response_model=CommentOut,
    status_code=status.HTTP_201_CREATED,
)
def create_comment(
    workspace_id: UUID,
    project_id: UUID,
    task_id: UUID,
    payload: CommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Comment:
    get_membership(db, workspace_id, current_user.id)
    task = db.get(Task, task_id)
    if not task or task.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    comment = Comment(task_id=task_id, author_id=current_user.id, body=payload.body.strip())
    db.add(comment)
    db.commit()
    return (
        db.query(Comment)
        .options(joinedload(Comment.author))
        .filter(Comment.id == comment.id)
        .one()
    )


@router.delete(
    "/workspaces/{workspace_id}/projects/{project_id}/tasks/{task_id}/comments/{comment_id}",
    response_model=MessageOut,
)
def delete_comment(
    workspace_id: UUID,
    project_id: UUID,
    task_id: UUID,
    comment_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageOut:
    get_membership(db, workspace_id, current_user.id)
    comment = (
        db.query(Comment)
        .filter(Comment.id == comment_id, Comment.task_id == task_id)
        .first()
    )
    if not comment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
    if comment.author_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Can only delete your own comments")
    db.delete(comment)
    db.commit()
    return MessageOut(message="Comment deleted")


@router.get(
    "/workspaces/{workspace_id}/projects/{project_id}/tasks/{task_id}/subtasks",
    response_model=list[TaskOut],
)
def list_subtasks(
    workspace_id: UUID,
    project_id: UUID,
    task_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict]:
    get_membership(db, workspace_id, current_user.id)
    parent = db.get(Task, task_id)
    if not parent or parent.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    tasks = (
        db.query(Task)
        .options(
            joinedload(Task.assignees).joinedload(TaskAssignee.user),
            joinedload(Task.label_links).joinedload(TaskLabel.label),
        )
        .filter(Task.parent_id == task_id)
        .order_by(Task.position)
        .all()
    )
    return [serialize_task(t) for t in tasks]
