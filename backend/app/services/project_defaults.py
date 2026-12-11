from sqlalchemy.orm import Session

from app.models.project import Board, BoardColumn, Label, Project

DEFAULT_COLUMNS = [
    ("Backlog", False),
    ("Ready", False),
    ("In Progress", False),
    ("In Review", False),
    ("Done", True),
]

DEFAULT_LABELS = [
    ("Bug", "#DC2626"),
    ("Feature", "#0F766E"),
    ("Improvement", "#2563EB"),
]


def create_default_board(db: Session, project: Project) -> Board:
    board = Board(project_id=project.id, name="Main")
    db.add(board)
    db.flush()
    for i, (name, is_done) in enumerate(DEFAULT_COLUMNS):
        db.add(BoardColumn(board_id=board.id, name=name, position=i, is_done=is_done))
    for name, color in DEFAULT_LABELS:
        db.add(Label(project_id=project.id, name=name, color=color))
    db.flush()
    return board
