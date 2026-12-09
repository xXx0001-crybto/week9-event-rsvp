import json
from playwright.sync_api import sync_playwright

EV = {"id": "11111111-1111-1111-1111-111111111111", "title": "Spring meetup", "description": "", "starts_at": "2027-03-01T18:00:00Z",
      "location": "Library", "capacity": 2, "created_at": "2026-12-01T00:00:00Z", "updated_at": "2026-12-01T00:00:00Z"}
GUESTS = [{"id": "g1", "event_id": EV["id"], "name": "Ann Guest", "status": "yes", "created_at": "2026-12-02T00:00:00Z"}]
calls, fail_full = [], {"v": False}

def handle(route, request):
    url = request.url
    calls.append((request.method, url.split("/rest/v1/")[1][:40], request.post_data))
    h = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=h)
    if "/rpc/submit_rsvp" in url:
        if fail_full["v"]:
            return route.fulfill(status=400, headers=h, content_type="application/json", body=json.dumps({"message": "Event full"}))
        return route.fulfill(status=204, headers=h)
    body = {"events": [EV], "event_attendance": [{"event_id": EV["id"], "yes_count": 1, "no_count": 0}], "public_rsvps": GUESTS}
    for k, v in body.items():
        if f"/rest/v1/{k}" in url:
            return route.fulfill(status=200, headers=h, content_type="application/json", body=json.dumps(v))
    return route.fulfill(status=404, headers=h, body="{}")

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://mock.supabase.co/**", handle)
    pg.goto("http://localhost:4173/"); pg.wait_for_selector("text=Spring meetup")
    print("list shows event + '1 spot left':", pg.locator("text=1 spots left").count() == 1 or pg.locator("text=/1 spots? left/").count() >= 1)
    pg.goto("http://localhost:4173/event/" + EV["id"]); pg.wait_for_selector("text=Ann Guest")
    page_text = pg.inner_text("body")
    print("guest list shows name:", "Ann Guest" in page_text, "| shows any email address:", "@" in page_text.replace("jane@example.com", ""))
    pg.fill("#rsvp-name", "  Bob  "); pg.fill("#rsvp-email", "  BOB@Example.com ")
    pg.click("text=RSVP Yes"); pg.wait_for_selector("text=on the list")
    rpc = [c for c in calls if "rpc/submit_rsvp" in c[1] and c[0] == "POST"][-1]
    print("RSVP sent through submit_rsvp:", rpc[2])
    fail_full["v"] = True
    pg.fill("#rsvp-name", "Cy"); pg.fill("#rsvp-email", "cy@x.com"); pg.click("text=RSVP Yes")
    pg.wait_for_selector("text=this event is full")
    print("'Event full' error from the database shown to the visitor: True")
    pg.fill("#rsvp-name", "x" * 101); pg.fill("#rsvp-email", "cy@x.com"); pg.click("text=RSVP Yes")
    print("over-long name blocked in the browser:", pg.locator("text=at most 100").count() == 1)
    print("page errors:", errs)
    b.close()
