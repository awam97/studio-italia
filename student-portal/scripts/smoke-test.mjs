const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(path, options = {}) {
  return fetch(`${baseUrl}${path}`, { redirect: "manual", ...options });
}

async function login(email, password) {
  const response = await request("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  assert(response.status === 200, `login failed for ${email}`);
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  assert(cookie, `session cookie missing for ${email}`);
  return cookie;
}

const health = await request("/api/health");
assert(health.status === 200, "health check failed");

const studentCookie = await login("student@studio-italia.local", "student123");
const studentMe = await request("/api/auth/me", { headers: { cookie: studentCookie } });
assert(studentMe.status === 200, "student session check failed");
const studentNotifications = await request("/api/notifications", { headers: { cookie: studentCookie } });
assert(studentNotifications.status === 200, "student notifications failed");
const invalidAppointment = await request("/api/student/appointments", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ startsAt: "not-a-date", endsAt: "not-a-date" }) });
assert(invalidAppointment.status === 400, "appointment validation failed");
const studentAdvisorAccess = await request("/api/advisor/students", { headers: { cookie: studentCookie } });
assert(studentAdvisorAccess.status === 307 || studentAdvisorAccess.status === 401, "student accessed advisor API");

const advisorCookie = await login("advisor@studio-italia.local", "advisor123");
const advisorPage = await request("/advisor", { headers: { cookie: advisorCookie } });
assert(advisorPage.status === 200, "advisor page failed");
const advisorStudents = await request("/api/advisor/students", { headers: { cookie: advisorCookie } });
assert(advisorStudents.status === 200, "advisor students API failed");

console.log("Smoke test passed: health, authentication, roles, notifications, validation, and advisor access.");
