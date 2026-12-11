"""Seed demo user, workspace, project, and sample tasks."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.project import Board, BoardColumn, Project
from app.models.task import Priority, Task, TaskAssignee, TaskLabel
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, WorkspaceRole
from app.services.project_defaults import create_default_board
from app.services.slug import unique_workspace_slug


def seed() -> None:
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "demo@flowboard.app").first()
        if not user:
            user = User(
                email="demo@flowboard.app",
                name="Demo User",
                password_hash=hash_password("password123"),
            )
            db.add(user)
            db.flush()

        workspace = (
            db.query(Workspace)
            .join(WorkspaceMember)
            .filter(WorkspaceMember.user_id == user.id, Workspace.slug == "acme")
            .first()
        )
        if not workspace:
            workspace = Workspace(name="Acme", slug=unique_workspace_slug(db, "Acme"))
            # force slug acme if free
            if not db.query(Workspace).filter(Workspace.slug == "acme").first():
                workspace.slug = "acme"
            db.add(workspace)
            db.flush()
            db.add(
                WorkspaceMember(
                    workspace_id=workspace.id,
                    user_id=user.id,
                    role=WorkspaceRole.owner,
                )
            )

        project = (
            db.query(Project)
            .filter(Project.workspace_id == workspace.id, Project.key == "DEMO")
            .first()
        )
        if not project:
            project = Project(
                workspace_id=workspace.id,
                name="Demo Project",
                key="DEMO",
                description="Sample project for Flowboard",
            )
            db.add(project)
            db.flush()
            board = create_default_board(db, project)
        else:
            board = db.query(Board).filter(Board.project_id == project.id).first()

        if board and db.query(Task).filter(Task.project_id == project.id).count() == 0:
            columns = (
                db.query(BoardColumn)
                .filter(BoardColumn.board_id == board.id)
                .order_by(BoardColumn.position)
                .all()
            )
            by_name = {c.name: c for c in columns}
            samples = [
                ("Welcome to Flowboard", by_name["Backlog"], Priority.medium, 0),
                ("Set up your first board", by_name["Ready"], Priority.high, 0),
                ("Drag me to another column", by_name["In Progress"], Priority.urgent, 0),
                ("Review the task drawer", by_name["In Review"], Priority.low, 0),
                ("Ship the MVP", by_name["Done"], Priority.high, 0),
            ]
            for title, column, priority, pos in samples:
                number = project.next_task_number
                project.next_task_number = number + 1
                task = Task(
                    project_id=project.id,
                    board_id=board.id,
                    column_id=column.id,
                    title=title,
                    description=f"Sample task: {title}",
                    priority=priority,
                    position=pos,
                    number=number,
                )
                db.add(task)
                db.flush()
                db.add(TaskAssignee(task_id=task.id, user_id=user.id))
                if project.labels:
                    db.add(TaskLabel(task_id=task.id, label_id=project.labels[0].id))

        db.commit()
        print("Seed complete.")
        print("  email: demo@flowboard.app")
        print("  password: password123")
        print(f"  workspace: {workspace.slug} ({workspace.id})")
        print(f"  project: {project.key} ({project.id})")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
