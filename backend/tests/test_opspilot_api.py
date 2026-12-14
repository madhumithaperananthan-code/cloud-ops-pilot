# OpsPilot API regression tests (auth, RBAC, services, configs, logs, incidents, validation)
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
API = f"{BASE_URL}/api"

ADMIN = (os.environ.get("ADMIN_EMAIL", ""), os.environ.get("ADMIN_PASSWORD", ""))
ENG = (os.environ.get("ENGINEER_EMAIL", ""), os.environ.get("ENGINEER_PASSWORD", ""))
REV = (os.environ.get("REVIEWER_EMAIL", ""), os.environ.get("REVIEWER_PASSWORD", ""))


def login(creds):
    r = requests.post(f"{API}/auth/login", json={"email": creds[0], "password": creds[1]}, timeout=30)
    assert r.status_code == 200, r.text
    return r.json()["token"]


def hdr(tok):
    return {"Authorization": f"Bearer {tok}"}


@pytest.fixture(scope="module")
def admin():
    return hdr(login(ADMIN))


@pytest.fixture(scope="module")
def eng():
    return hdr(login(ENG))


@pytest.fixture(scope="module")
def rev():
    return hdr(login(REV))


@pytest.fixture(scope="module")
def services(eng):
    r = requests.get(f"{API}/services", headers=eng, timeout=30)
    assert r.status_code == 200
    return {s["name"]: s for s in r.json()["services"]}


# Health + auth
class TestAuth:
    def test_health(self):
        r = requests.get(f"{API}/health", timeout=30)
        assert r.status_code == 200 and r.json()["status"] == "ok"

    def test_login_roles(self):
        for creds, role in [(ADMIN, "admin"), (ENG, "engineer"), (REV, "reviewer")]:
            r = requests.post(f"{API}/auth/login", json={"email": creds[0], "password": creds[1]})
            assert r.status_code == 200
            assert r.json()["user"]["role"] == role
            assert "passwordHash" not in r.json()["user"]

    def test_invalid_login(self):
        r = requests.post(f"{API}/auth/login", json={"email": "nobody_x@opspilot.dev", "password": "bad"})
        assert r.status_code == 401
        assert r.json()["error"]["code"] == "INVALID_CREDENTIALS"

    def test_no_token_401(self):
        r = requests.get(f"{API}/services")
        assert r.status_code == 401

    def test_bad_token_401(self):
        r = requests.get(f"{API}/services", headers=hdr("garbage"))
        assert r.status_code == 401

    def test_register_reviewer_and_lockout(self):
        email = f"test_{uuid.uuid4().hex[:8]}@example.com"
        r = requests.post(f"{API}/auth/register", json={"name": "TEST_User", "email": email, "password": "Passw0rd123"})
        assert r.status_code == 201, r.text
        assert r.json()["user"]["role"] == "reviewer"
        dup = requests.post(f"{API}/auth/register", json={"name": "TEST_User", "email": email, "password": "Passw0rd123"})
        assert dup.status_code == 409
        codes = [requests.post(f"{API}/auth/login", json={"email": email, "password": "WrongPass1"}).status_code for _ in range(5)]
        assert codes == [401] * 5
        locked = requests.post(f"{API}/auth/login", json={"email": email, "password": "Passw0rd123"})
        assert locked.status_code == 429
        assert locked.json()["error"]["code"] == "ACCOUNT_LOCKED"

    def test_register_validation(self):
        r = requests.post(f"{API}/auth/register", json={"name": "a", "email": "bad", "password": "short"})
        assert r.status_code == 400
        err = r.json()["error"]
        assert err["code"] == "VALIDATION_ERROR"
        assert isinstance(err["details"], list) and len(err["details"]) >= 3


# Services / RBAC / validation
class TestServices:
    def test_dashboard(self, eng):
        r = requests.get(f"{API}/dashboard", headers=eng)
        assert r.status_code == 200
        print(list(r.json().keys()))

    def test_create_service_dup_and_validation(self, eng, services):
        name = f"test-svc-{uuid.uuid4().hex[:6]}"
        body = {"name": name, "environment": "production", "owner": "TEST_owner", "version": "1.0.0",
                "dependencies": [services["orders-db"]["id"]] if "orders-db" in services else []}
        r = requests.post(f"{API}/services", json=body, headers=eng)
        assert r.status_code == 201, r.text
        sid = r.json()["service"]["id"]
        try:
            g = requests.get(f"{API}/services/{sid}", headers=eng)
            assert g.status_code == 200 and g.json()["service"]["name"] == name
            d = requests.post(f"{API}/services", json=body, headers=eng)
            assert d.status_code == 409, d.text
            p = requests.patch(f"{API}/services/{sid}", json={"version": "1.0.1"}, headers=eng)
            assert p.status_code == 200 and p.json()["service"]["version"] == "1.0.1"
            dep = requests.post(f"{API}/services/{sid}/deployments", json={"version": "1.0.2"}, headers=eng)
            assert dep.status_code == 201
            e = requests.patch(f"{API}/services/{sid}", json={}, headers=eng)
            assert e.status_code == 400
        finally:
            assert requests.delete(f"{API}/services/{sid}", headers=eng).status_code == 204
        assert requests.get(f"{API}/services/{sid}", headers=eng).status_code == 404

    def test_invalid_objectid(self, eng):
        r = requests.get(f"{API}/services/not-an-id", headers=eng)
        assert r.status_code == 400

    def test_bad_body(self, eng):
        r = requests.post(f"{API}/services", json={"name": "BAD NAME!!"}, headers=eng)
        assert r.status_code == 400
        assert r.json()["error"]["code"] == "VALIDATION_ERROR"
        assert r.json()["error"]["details"]

    def test_unknown_dependency(self, eng):
        r = requests.post(f"{API}/services", json={"name": "test-unk-dep", "environment": "production", "owner": "TEST_o",
                                                   "version": "1", "dependencies": ["0" * 24]}, headers=eng)
        print("unknown dep:", r.status_code, r.text[:200])
        assert r.status_code == 400

    def test_reviewer_forbidden(self, rev, services):
        sid = next(iter(services.values()))["id"]
        calls = [
            requests.post(f"{API}/services", json={"name": "x-y"}, headers=rev),
            requests.patch(f"{API}/services/{sid}", json={"version": "9"}, headers=rev),
            requests.post(f"{API}/configs/compare", json={}, headers=rev),
            requests.post(f"{API}/incidents", json={}, headers=rev),
            requests.post(f"{API}/demo/reset", headers=rev),
            requests.get(f"{API}/users", headers=rev),
        ]
        for c in calls:
            assert c.status_code == 403, c.text
            assert c.json()["error"]["code"] == "FORBIDDEN" and c.json()["error"]["message"]

    def test_engineer_not_admin(self, eng):
        assert requests.get(f"{API}/users", headers=eng).status_code == 403


# Config + logs + incidents end-to-end
class TestFlow:
    def test_full_flow(self, eng, services):
        samples = requests.get(f"{API}/demo/samples", headers=eng).json()
        cfg = samples["config"]
        c = requests.post(f"{API}/configs/compare", headers=eng, json={"name": "TEST_cfg", "expected": cfg["expected"], "actual": cfg["actual"]})
        assert c.status_code == 201, c.text
        comp = c.json()["comparison"]
        print("comparison keys:", list(comp.keys()))
        diffs = comp.get("differences") or comp.get("diffs") or comp.get("changes") or []
        port = [d for d in diffs if d.get("path") == "database.port" or d.get("key") == "database.port"]
        assert port, f"no database.port diff: {diffs[:3]}"
        print("port diff:", port[0])
        bad = requests.post(f"{API}/configs/compare", headers=eng, json={"name": "TEST_bad", "format": "json", "expected": "{bad", "actual": "{}"})
        assert bad.status_code in (400, 422), bad.text

        lg = samples["log"]
        u = requests.post(f"{API}/logs", headers=eng, files={"file": ("orders-api.log", lg["content"], "text/plain")})
        assert u.status_code == 201, u.text
        log = u.json()["log"]
        econ = [g for g in log["groups"] if "ECONNREFUSED" in g["signature"]]
        assert econ and econ[0]["count"] == 24, [(g["signature"], g["count"]) for g in log["groups"]]
        rej = requests.post(f"{API}/logs", headers=eng, files={"file": ("x.json", "{}", "application/json")})
        assert rej.status_code == 400

        eng_users = requests.get(f"{API}/users/assignable", headers=eng).json()["users"]
        maya = next(x for x in eng_users if x["role"] == "engineer")
        svc = services.get("api-gateway") or next(iter(services.values()))
        inc = requests.post(f"{API}/incidents", headers=eng, json={
            "title": "TEST_ orders outage", "severity": "critical", "serviceId": svc["id"], "assigneeId": maya["id"],
            "linkedConfigIds": [comp["id"]], "linkedLogGroups": [{"logUploadId": log["id"], "fingerprint": econ[0]["fingerprint"]}]})
        assert inc.status_code == 201, inc.text
        iid = inc.json()["incident"]["id"]
        d = requests.get(f"{API}/incidents/{iid}", headers=eng)
        assert d.status_code == 200
        an = d.json()["analysis"]
        assert "database.port" in str(an)
        assert "5432" in str(an)
        bad_tr = requests.patch(f"{API}/incidents/{iid}", headers=eng, json={"status": "resolved"})
        assert bad_tr.status_code == 400
        s = requests.patch(f"{API}/incidents/{iid}", headers=eng, json={"status": "investigating"})
        assert s.status_code == 200 and s.json()["incident"]["status"] == "investigating"
        n = requests.post(f"{API}/incidents/{iid}/notes", headers=eng, json={"message": "TEST_ note"})
        assert n.status_code == 201 and any(t["message"] == "TEST_ note" for t in n.json()["timeline"])
        rv = requests.post(f"{API}/incidents/{iid}/resolve", headers=eng, json={"rootCause": "Port changed", "fix": "Restored 5432"})
        assert rv.status_code == 200 and rv.json()["incident"]["status"] == "resolved"
        again = requests.post(f"{API}/incidents/{iid}/resolve", headers=eng, json={"rootCause": "Port changed", "fix": "Restored 5432"})
        assert again.status_code == 409
        rp = requests.get(f"{API}/incidents/{iid}/report", headers=eng)
        assert rp.status_code == 200 and "Restored 5432" in rp.json()["markdown"]
        ins = requests.get(f"{API}/insights", headers=eng)
        assert ins.status_code == 200
        act = requests.get(f"{API}/activity", headers=eng)
        assert act.status_code == 200 and len(act.json()["activity"]) > 0
        # cleanup created log/config (incidents have no delete endpoint)
        requests.delete(f"{API}/logs/{log['id']}", headers=eng)

    def test_incident_validation(self, eng):
        r = requests.post(f"{API}/incidents", headers=eng, json={"title": "abc", "severity": "nope"})
        assert r.status_code == 400 and r.json()["error"]["code"] == "VALIDATION_ERROR"
        r2 = requests.post(f"{API}/incidents", headers=eng, json={"title": "TEST_valid title", "severity": "low", "linkedConfigIds": ["0" * 24]})
        assert r2.status_code == 400
