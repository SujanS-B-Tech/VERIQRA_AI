def test_root_endpoint(client):
    """Verifies that the root endpoint responds with application metadata."""
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Veriqra AI"
    assert "tagline" in data
    assert data["health"] == "/api/v1/health"


def test_health_check_endpoint(client):
    """Verifies that /api/v1/health returns healthy status, system info, and database connection."""
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] in ["healthy", "degraded"]
    assert "timestamp" in data
    assert data["system"]["project_name"] == "Veriqra AI"
    assert data["database"]["status"] == "connected"
    assert data["database"]["dialect"] in ["sqlite", "postgresql"]
    assert data["database"]["latency_ms"] >= 0
    assert data["modules"]["module_1_foundation"] == "active"


def test_readiness_probe(client):
    """Verifies that the /api/v1/health/ready readiness probe reports ready."""
    response = client.get("/api/v1/health/ready")
    assert response.status_code == 200
    data = response.json()
    assert data["ready"] is True
    assert data["database"] == "connected"


def test_cors_headers(client):
    """Verifies that CORS headers are appropriately returned for allowed origins."""
    headers = {
        "Origin": "http://localhost:5173",
        "Access-Control-Request-Method": "GET",
    }
    response = client.get("/api/v1/health", headers={"Origin": "http://localhost:5173"})
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_centralized_error_handling_not_found(client):
    """Verifies that ResourceNotFoundError returns structured 404 response."""
    response = client.get("/api/v1/health/simulate-error?error_type=not_found")
    assert response.status_code == 404
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "RESOURCE_NOT_FOUND"
    assert "VerificationDocument" in data["error"]["message"]
    assert "timestamp" in data["error"]


def test_centralized_error_handling_bad_request(client):
    """Verifies that BadRequestError returns structured 400 response."""
    response = client.get("/api/v1/health/simulate-error?error_type=bad_request")
    assert response.status_code == 400
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "BAD_REQUEST"
    assert data["error"]["details"] == {"parameter": "error_type"}


def test_centralized_error_handling_unhandled(client):
    """Verifies that unhandled exceptions are caught and formatted as structured 500 response."""
    response = client.get("/api/v1/health/simulate-error?error_type=unhandled")
    assert response.status_code == 500
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "INTERNAL_SERVER_ERROR"

