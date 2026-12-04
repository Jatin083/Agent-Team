import time

from fastapi.testclient import TestClient

from app.main import app


def test_api_research_flow():
    with TestClient(app) as c:
        r = c.post("/api/auth/register", json={"name": "T", "email": "api-test@example.com", "password": "password123"})
        assert r.status_code == 201
        h = {"Authorization": f"Bearer {r.json()['token']}"}
        assert c.get("/api/health").json()["search"] == "mock"
        tid = c.post("/api/tasks", json={"user_input": "What is edge computing", "mode": "research"}, headers=h).json()["id"]
        for _ in range(100):
            d = c.get(f"/api/tasks/{tid}", headers=h).json()
            if d["task"]["status"] in ("completed", "failed", "max_iterations"):
                break
            time.sleep(0.05)
        assert d["task"]["status"] == "completed" and d["task"]["mode"] == "research"
        assert d["final_report"]["sources"]
        assert c.get("/api/tasks", headers=h).json()[0]["mode"] == "research"
        assert c.post("/api/tasks", json={"user_input": "abc def", "mode": "poem"}, headers=h).status_code == 422
