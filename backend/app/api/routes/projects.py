from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user, get_membership
from app.db.session import get_db
from app.models.project import Board, BoardColumn, Label, Project
from app.models.user import User
from app.models.workspace import WorkspaceRole
from app.schemas.common import MessageOut
from app.schemas.project import (
    BoardOut,
    ColumnUpdate,
    ColumnsReorder,
    LabelCreate,
    LabelOut,
    LabelUpdate,
    ProjectCreate,
    ProjectOut,
    ProjectUpdate,
)
from app.services.project_defaults import create_default_board

router = APIRouter(tags=["projects"])


def _get_project(db: Session, workspace_id: UUID, project_id: UUID) -> Project:
    project = (
        db.query(Project)
        .filter(Project.id == project_id, Project.workspace_id == workspace_id)
        .first()
    )
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return project


@router.get("/workspaces/{workspace_id}/projects", response_model=list[ProjectOut])
def list_projects(
    workspace_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Project]:
    get_membership(db, workspace_id, current_user.id)
    return (
        db.query(Project)
        .filter(Project.workspace_id == workspace_id)
        .order_by(Project.created_at.desc())
        .all()
    )


@router.post(
    "/workspaces/{workspace_id}/projects",
    response_model=ProjectOut,
    status_code=status.HTTP_201_CREATED,
)
def create_project(
    workspace_id: UUID,
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Project:
    get_membership(db, workspace_id, current_user.id)
    key = payload.key.upper()
    existing = (
        db.query(Project).filter(Project.workspace_id == workspace_id, Project.key == key).first()
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Project key already exists")
    project = Project(
        workspace_id=workspace_id,
        name=payload.name.strip(),
        key=key,
        description=payload.description,
    )
    db.add(project)
    db.flush()
    create_default_board(db, project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/workspaces/{workspace_id}/projects/{project_id}", response_model=ProjectOut)
def get_project(
    workspace_id: UUID,
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Project:
    get_membership(db, workspace_id, current_user.id)
    return _get_project(db, workspace_id, project_id)


@router.patch("/workspaces/{workspace_id}/projects/{project_id}", response_model=ProjectOut)
def update_project(
    workspace_id: UUID,
    project_id: UUID,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Project:
    membership = get_membership(db, workspace_id, current_user.id)
    if membership.role not in (WorkspaceRole.owner, WorkspaceRole.admin, WorkspaceRole.member):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
    project = _get_project(db, workspace_id, project_id)
    if payload.name is not None:
        project.name = payload.name.strip()
    if "description" in payload.model_fields_set:
        project.description = payload.description
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/workspaces/{workspace_id}/projects/{project_id}/board", response_model=BoardOut)
def get_board(
    workspace_id: UUID,
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Board:
    get_membership(db, workspace_id, current_user.id)
    _get_project(db, workspace_id, project_id)
    board = (
        db.query(Board)
        .options(joinedload(Board.columns))
        .filter(Board.project_id == project_id)
        .order_by(Board.created_at)
        .first()
    )
    if not board:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")
    return board


@router.patch(
    "/workspaces/{workspace_id}/projects/{project_id}/columns/{column_id}",
    response_model=BoardOut,
)
def update_column(
    workspace_id: UUID,
    project_id: UUID,
    column_id: UUID,
    payload: ColumnUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Board:
    get_membership(db, workspace_id, current_user.id)
    board = (
        db.query(Board)
        .options(joinedload(Board.columns))
        .filter(Board.project_id == project_id)
        .first()
    )
    if not board:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")
    column = next((c for c in board.columns if c.id == column_id), None)
    if not column:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Column not found")
    if payload.name is not None:
        column.name = payload.name.strip()
    if payload.position is not None:
        column.position = payload.position
    db.add(column)
    db.commit()
    return (
        db.query(Board)
        .options(joinedload(Board.columns))
        .filter(Board.id == board.id)
        .one()
    )


@router.put(
    "/workspaces/{workspace_id}/projects/{project_id}/columns/reorder",
    response_model=BoardOut,
)
def reorder_columns(
    workspace_id: UUID,
    project_id: UUID,
    payload: ColumnsReorder,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Board:
    get_membership(db, workspace_id, current_user.id)
    board = (
        db.query(Board)
        .options(joinedload(Board.columns))
        .filter(Board.project_id == project_id)
        .first()
    )
    if not board:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")
    by_id = {c.id: c for c in board.columns}
    if set(payload.column_ids) != set(by_id.keys()):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="column_ids must match board columns")
    for i, cid in enumerate(payload.column_ids):
        by_id[cid].position = i
        db.add(by_id[cid])
    db.commit()
    return (
        db.query(Board)
        .options(joinedload(Board.columns))
        .filter(Board.id == board.id)
        .one()
    )


@router.get("/workspaces/{workspace_id}/projects/{project_id}/labels", response_model=list[LabelOut])
def list_labels(
    workspace_id: UUID,
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Label]:
    get_membership(db, workspace_id, current_user.id)
    _get_project(db, workspace_id, project_id)
    return db.query(Label).filter(Label.project_id == project_id).order_by(Label.name).all()


@router.post(
    "/workspaces/{workspace_id}/projects/{project_id}/labels",
    response_model=LabelOut,
    status_code=status.HTTP_201_CREATED,
)
def create_label(
    workspace_id: UUID,
    project_id: UUID,
    payload: LabelCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Label:
    get_membership(db, workspace_id, current_user.id)
    _get_project(db, workspace_id, project_id)
    label = Label(project_id=project_id, name=payload.name.strip(), color=payload.color)
    db.add(label)
    try:
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Label name already exists") from exc
    db.refresh(label)
    return label


@router.patch(
    "/workspaces/{workspace_id}/projects/{project_id}/labels/{label_id}",
    response_model=LabelOut,
)
def update_label(
    workspace_id: UUID,
    project_id: UUID,
    label_id: UUID,
    payload: LabelUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Label:
    get_membership(db, workspace_id, current_user.id)
    label = (
        db.query(Label).filter(Label.id == label_id, Label.project_id == project_id).first()
    )
    if not label:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Label not found")
    if payload.name is not None:
        label.name = payload.name.strip()
    if payload.color is not None:
        label.color = payload.color
    db.add(label)
    db.commit()
    db.refresh(label)
    return label


@router.delete(
    "/workspaces/{workspace_id}/projects/{project_id}/labels/{label_id}",
    response_model=MessageOut,
)
def delete_label(
    workspace_id: UUID,
    project_id: UUID,
    label_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageOut:
    get_membership(db, workspace_id, current_user.id)
    label = (
        db.query(Label).filter(Label.id == label_id, Label.project_id == project_id).first()
    )
    if not label:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Label not found")
    db.delete(label)
    db.commit()
    return MessageOut(message="Label deleted")
