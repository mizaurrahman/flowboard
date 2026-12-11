from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, projects, tasks, workspaces
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(title="Flowboard API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

prefix = "/api/v1"
app.include_router(auth.router, prefix=prefix)
app.include_router(workspaces.router, prefix=prefix)
app.include_router(projects.router, prefix=prefix)
app.include_router(tasks.router, prefix=prefix)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
