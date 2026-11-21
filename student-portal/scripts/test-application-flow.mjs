import { readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";
const parsedUrl = new URL(baseUrl);
if (!(["localhost", "127.0.0.1"].includes(parsedUrl.hostname))) throw new Error("Application flow test runs only against a local development server");

const dataFile = path.resolve(process.cwd(), "data", "studio-italia.json");
const avatarDirectory = path.resolve(process.cwd(), "storage", "avatars");
const originalData = await readFile(dataFile);
let uploadedAvatarKey = null;
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const request = (url, options = {}) => fetch(`${baseUrl}${url}`, { redirect: "manual", ...options });

async function login(email, password) {
  const response = await request("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  assert(response.status === 200, `Could not sign in as ${email}`);
  return response.headers.get("set-cookie").split(";")[0];
}

try {
  const health = await request("/api/health");
  const healthBody = await health.json();
  assert(healthBody.checks?.launch === "not-evaluated", "The server is not in local development mode");
  const studentCookie = await login("student@studio-italia.local", "student123");
  const advisorCookie = await login("advisor@studio-italia.local", "advisor123");
  const studentHeaders = { cookie: studentCookie, "content-type": "application/json" };
  const advisorHeaders = { cookie: advisorCookie, "content-type": "application/json" };
  const previousOverview = await (await request("/api/student/overview", { headers: { cookie: studentCookie } })).json();

  const clearPrice = await request("/api/advisor/standard-phases/1", { method: "PATCH", headers: advisorHeaders, body: JSON.stringify({ priceCents: 0 }) });
  assert(clearPrice.status === 200, "Advisor could not clear the standard price");
  const submission = await request("/api/student/applications", { method: "POST", headers: studentHeaders, body: JSON.stringify({ country: "Italy", university: "University of Padua", applicationDate: "2027-09-01", studyType: "MASTER" }) });
  assert(submission.status === 201, `Student submission failed with HTTP ${submission.status}`);
  const { application } = await submission.json();
  assert(application?.id, "Application ID was not returned");

  const overviewResponse = await request(`/api/student/overview?applicationId=${encodeURIComponent(application.id)}`, { headers: { cookie: studentCookie } });
  assert(overviewResponse.status === 200, "Student could not open the new application");
  const overview = await overviewResponse.json();
  assert(overview.application?.id === application.id && overview.application?.university === "University of Padua" && overview.application?.studyType === "MASTER", "Submitted details were not saved");
  assert(overview.advisor?.id === previousOverview.advisor?.id, "A second application did not keep the existing advisor");
  assert(overview.applications?.some((item) => item.id === application.id), "Application switcher data is missing the new application");
  assert(overview.phases?.length === 4 && overview.phases.filter((phase) => phase.status === "CURRENT").length === 1, "New application does not have the standard phase journey");

  const payment = await request("/api/student/payments", { method: "POST", headers: studentHeaders, body: JSON.stringify({ applicationId: application.id }) });
  assert(payment.status === 409, "An unpriced phase could be sent to checkout");
  const setPrice = await request("/api/advisor/standard-phases/1", { method: "PATCH", headers: advisorHeaders, body: JSON.stringify({ priceCents: 15000 }) });
  assert(setPrice.status === 200, "Advisor could not set a standard phase price");
  const updatedOverview = await (await request(`/api/student/overview?applicationId=${encodeURIComponent(application.id)}`, { headers: { cookie: studentCookie } })).json();
  assert(updatedOverview.phases?.find((phase) => phase.order === 1)?.priceCents === 15000, "Global pricing did not reach the unpaid application");

  const advisorStudents = await (await request("/api/advisor/students", { headers: { cookie: advisorCookie } })).json();
  assert(advisorStudents.students?.some((item) => item.application?.id === application.id), "Advisor cannot see the submitted application");
  const advisorNotifications = await (await request("/api/notifications", { headers: { cookie: advisorCookie } })).json();
  assert(advisorNotifications.notifications?.some((item) => item.title === "New application submitted"), "Advisor was not notified");
  const advisorId = previousOverview.advisor?.id;
  assert(advisorId, "Demo student has no advisor to test the support photo");
  const originalAdvisor = JSON.parse(originalData).users.find((user) => user.id === advisorId);
  if (!originalAdvisor?.avatarStorageKey) {
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7A3yQAAAAASUVORK5CYII=", "base64");
    const form = new FormData();
    form.set("file", new Blob([png], { type: "image/png" }), "advisor-test.png");
    const upload = await request("/api/profile/avatar", { method: "POST", headers: { cookie: advisorCookie }, body: form });
    assert(upload.status === 201, "Advisor photo upload failed");
    uploadedAvatarKey = JSON.parse(await readFile(dataFile, "utf8")).users.find((user) => user.id === advisorId)?.avatarStorageKey ?? null;
  }
  const studentDashboard = await (await request(`/student?applicationId=${encodeURIComponent(application.id)}`, { headers: { cookie: studentCookie } })).text();
  assert(studentDashboard.includes(`/api/profile/avatar?userId=${encodeURIComponent(advisorId)}`), "Support team did not render the advisor photo");
  const advisorPhoto = await request(`/api/profile/avatar?userId=${encodeURIComponent(advisorId)}`, { headers: { cookie: studentCookie } });
  assert(advisorPhoto.status === 200 && advisorPhoto.headers.get("content-type")?.includes("image/png"), "Student cannot view the assigned advisor photo");
  const unrelatedPhoto = await request("/api/profile/avatar?userId=unrelated-user", { headers: { cookie: studentCookie } });
  assert(unrelatedPhoto.status === 404, "Student could request an unrelated profile photo");
  console.log("Application flow passed: submission, advisor assignment, standard pricing, checkout guard, notifications, and advisor photo.");
} finally {
  await writeFile(dataFile, originalData);
  if (uploadedAvatarKey && path.basename(uploadedAvatarKey) === uploadedAvatarKey) await unlink(path.join(avatarDirectory, uploadedAvatarKey));
}
