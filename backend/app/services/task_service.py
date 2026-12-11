from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.project import BoardColumn, Label, Project
from app.models.task import Task, TaskAssignee, TaskLabel
from app.models.user import User
from app.schemas.task import TaskCreate, TaskMove, TaskUpdate


def load_task(db: Session, task_id: UUID) -> Task | None:
    return (
        db.query(Task)
        .options(
            joinedload(Task.assignees).joinedload(TaskAssignee.user),
            joinedload(Task.label_links).joinedload(TaskLabel.label),
        )
        .filter(Task.id == task_id)
        .first()
    )


def serialize_task(task: Task) -> dict:
    return {
        "id": task.id,
        "project_id": task.project_id,
        "board_id": task.board_id,
        "column_id": task.column_id,
        "parent_id": task.parent_id,
        "title": task.title,
        "description": task.description,
        "priority": task.priority,
        "due_date": task.due_date,
        "position": task.position,
        "number": task.number,
        "created_at": task.created_at,
        "updated_at": task.updated_at,
        "assignees": [a.user for a in task.assignees],
        "labels": [link.label for link in task.label_links],
    }


def next_position(db: Session, column_id: UUID) -> int:
    max_pos = db.query(func.max(Task.position)).filter(Task.column_id == column_id).scalar()
    return (max_pos or 0) + 1 if max_pos is not None else 0


def allocate_task_number(db: Session, project: Project) -> int:
    number = project.next_task_number
    project.next_task_number = number + 1
    db.add(project)
    return number


def set_assignees(db: Session, task: Task, assignee_ids: list[UUID], workspace_user_ids: set[UUID]) -> None:
    for uid in assignee_ids:
        if uid not in workspace_user_ids:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid assignee: {uid}")
    task.assignees.clear()
    db.flush()
    for uid in assignee_ids:
        task.assignees.append(TaskAssignee(user_id=uid))


def set_labels(db: Session, task: Task, label_ids: list[UUID], project_id: UUID) -> None:
    if label_ids:
        labels = db.query(Label).filter(Label.project_id == project_id, Label.id.in_(label_ids)).all()
        if len(labels) != len(set(label_ids)):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid label id")
    task.label_links.clear()
    db.flush()
    for lid in label_ids:
        task.label_links.append(TaskLabel(label_id=lid))


def create_task(
    db: Session,
    project: Project,
    board_id: UUID,
    data: TaskCreate,
    workspace_user_ids: set[UUID],
) -> Task:
    column = db.get(BoardColumn, data.column_id)
    if not column or column.board_id != board_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid column")
    if data.parent_id:
        parent = db.get(Task, data.parent_id)
        if not parent or parent.project_id != project.id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid parent task")

    task = Task(
        project_id=project.id,
        board_id=board_id,
        column_id=data.column_id,
        parent_id=data.parent_id,
        title=data.title,
        description=data.description,
        priority=data.priority,
        due_date=data.due_date,
        position=next_position(db, data.column_id),
        number=allocate_task_number(db, project),
    )
    db.add(task)
    db.flush()
    set_assignees(db, task, data.assignee_ids, workspace_user_ids)
    set_labels(db, task, data.label_ids, project.id)
    db.commit()
    return load_task(db, task.id)  # type: ignore[return-value]


def update_task(
    db: Session,
    task: Task,
    data: TaskUpdate,
    workspace_user_ids: set[UUID],
) -> Task:
    if data.title is not None:
        task.title = data.title
    if data.description is not None:
        task.description = data.description
    if data.priority is not None:
        task.priority = data.priority
    if "due_date" in data.model_fields_set:
        task.due_date = data.due_date
    if "parent_id" in data.model_fields_set:
        if data.parent_id == task.id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Task cannot be its own parent")
        if data.parent_id:
            parent = db.get(Task, data.parent_id)
            if not parent or parent.project_id != task.project_id:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid parent task")
        task.parent_id = data.parent_id
    if data.assignee_ids is not None:
        set_assignees(db, task, data.assignee_ids, workspace_user_ids)
    if data.label_ids is not None:
        set_labels(db, task, data.label_ids, task.project_id)
    db.add(task)
    db.commit()
    return load_task(db, task.id)  # type: ignore[return-value]


def move_task(db: Session, task: Task, data: TaskMove) -> Task:
    column = db.get(BoardColumn, data.column_id)
    if not column or column.board_id != task.board_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid column")

    old_column_id = task.column_id
    old_position = task.position

    # Shift siblings in destination column to make room
    siblings = (
        db.query(Task)
        .filter(Task.column_id == data.column_id, Task.id != task.id)
        .order_by(Task.position)
        .all()
    )
    insert_at = min(data.position, len(siblings))
    if old_column_id == data.column_id:
        siblings = [t for t in siblings]
        # rebuild order excluding current, then insert
        ordered = [t for t in siblings if t.id != task.id]
        insert_at = min(data.position, len(ordered))
        ordered.insert(insert_at, task)
        for i, t in enumerate(ordered):
            t.position = i
            t.column_id = data.column_id
            db.add(t)
    else:
        # compact old column
        old_siblings = (
            db.query(Task)
            .filter(Task.column_id == old_column_id, Task.id != task.id)
            .order_by(Task.position)
            .all()
        )
        for i, t in enumerate(old_siblings):
            t.position = i
            db.add(t)
        ordered = list(siblings)
        insert_at = min(data.position, len(ordered))
        task.column_id = data.column_id
        ordered.insert(insert_at, task)
        for i, t in enumerate(ordered):
            t.position = i
            db.add(t)

    db.commit()
    _ = old_position  # silence unused in edge cases
    return load_task(db, task.id)  # type: ignore[return-value]


def workspace_member_user_ids(db: Session, workspace_id: UUID) -> set[UUID]:
    from app.models.workspace import WorkspaceMember

    rows = db.query(WorkspaceMember.user_id).filter(WorkspaceMember.workspace_id == workspace_id).all()
    return {r[0] for r in rows}
