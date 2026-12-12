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
  const submission = await request("/api/student/applications", { method: "POST", headers: studentHeaders, body: JSON.stringify({ title: "Padua master application", country: "Italy", university: "Università degli Studi di Padova", applicationDate: "2027-09-01", studyType: "MASTER" }) });
  assert(submission.status === 201, `Student submission failed with HTTP ${submission.status}`);
  const { application } = await submission.json();
  assert(application?.id, "Application ID was not returned");

  const overviewResponse = await request(`/api/student/overview?applicationId=${encodeURIComponent(application.id)}`, { headers: { cookie: studentCookie } });
  assert(overviewResponse.status === 200, "Student could not open the new application");
  const overview = await overviewResponse.json();
  assert(overview.application?.id === application.id && overview.application?.university === "Università degli Studi di Padova" && overview.application?.studyType === "MASTER", "Submitted details were not saved");
  assert(overview.advisor?.id === previousOverview.advisor?.id, "A second application did not keep the existing advisor");
  assert(overview.applications?.some((item) => item.id === application.id), "Application switcher data is missing the new application");
  assert(overview.phases?.length === 4 && overview.phases.filter((phase) => phase.status === "CURRENT").length === 1, "New application does not have the standard phase journey");

  const payment = await request("/api/student/payments", { method: "POST", headers: studentHeaders, body: JSON.stringify({ applicationId: application.id }) });
  assert(payment.status === 409, "An unpriced phase could be sent to checkout");
  const setPrice = await request("/api/advisor/standard-phases/1", { method: "PATCH", headers: advisorHeaders, body: JSON.stringify({ priceCents: 15000 }) });
  assert(setPrice.status === 200, "Advisor could not set a standard phase price");
  const updatedOverview = await (await request(`/api/student/overview?applicationId=${encodeURIComponent(application.id)}`, { headers: { cookie: studentCookie } })).json();
  const hiddenPhase = updatedOverview.phases?.find((phase) => phase.order === 1);
  assert(hiddenPhase?.priceCents === 0 && hiddenPhase?.priceShared === false, "A phase price reached the student before the advisor shared it");
  const studentPaymentsBefore = await (await request(`/api/student/payments?applicationId=${encodeURIComponent(application.id)}`, { headers: { cookie: studentCookie } })).json();
  assert(studentPaymentsBefore.phases?.every((phase) => phase.priceCents === 0), "The payments API leaked an unshared phase price");
  assert(!JSON.stringify(updatedOverview).includes("15000") && !JSON.stringify(studentPaymentsBefore).includes("15000"), "The unshared price appears in a student response");
  const hiddenCheckout = await request("/api/student/payments", { method: "POST", headers: studentHeaders, body: JSON.stringify({ applicationId: application.id }) });
  assert(hiddenCheckout.status === 409, "A phase could be paid before its price was shared");
  const studentShare = await request(`/api/advisor/phases/${encodeURIComponent(hiddenPhase.id)}/share-price`, { method: "POST", headers: studentHeaders, body: JSON.stringify({ priceCents: 100 }) });
  assert(studentShare.status === 307 || studentShare.status === 401, "A student reached the share price API");
  const crossSiteShare = await request(`/api/advisor/phases/${encodeURIComponent(hiddenPhase.id)}/share-price`, { method: "POST", headers: { ...advisorHeaders, origin: "https://evil.example" }, body: JSON.stringify({ priceCents: 12000 }) });
  assert(crossSiteShare.status === 403, "A cross-site price share was accepted");
  const invalidShare = await request(`/api/advisor/phases/${encodeURIComponent(hiddenPhase.id)}/share-price`, { method: "POST", headers: advisorHeaders, body: JSON.stringify({ priceCents: 0 }) });
  assert(invalidShare.status === 400, "A zero price could be shared");
  const share = await request(`/api/advisor/phases/${encodeURIComponent(hiddenPhase.id)}/share-price`, { method: "POST", headers: advisorHeaders, body: JSON.stringify({ priceCents: 12000 }) });
  assert(share.status === 200, `Advisor could not share the phase price (HTTP ${share.status})`);
  const sharedOverview = await (await request(`/api/student/overview?applicationId=${encodeURIComponent(application.id)}`, { headers: { cookie: studentCookie } })).json();
  const sharedPhase = sharedOverview.phases?.find((phase) => phase.order === 1);
  assert(sharedPhase?.priceCents === 12000 && sharedPhase?.priceShared === true, "The shared (student-specific) price did not reach the student");
  assert(sharedOverview.phases?.filter((phase) => phase.order !== 1).every((phase) => phase.priceCents === 0), "Sharing one phase revealed the other phases");
  const studentNotifications = await (await request("/api/notifications", { headers: { cookie: studentCookie } })).json();
  assert(studentNotifications.notifications?.some((item) => item.title === "Phase price shared"), "The student was not notified that the price was shared");
  const catalogChange = await request("/api/advisor/standard-phases/1", { method: "PATCH", headers: advisorHeaders, body: JSON.stringify({ priceCents: 17000 }) });
  assert(catalogChange.status === 200, "Advisor could not change the standard price");
  const afterCatalog = await (await request(`/api/student/overview?applicationId=${encodeURIComponent(application.id)}`, { headers: { cookie: studentCookie } })).json();
  assert(afterCatalog.phases?.find((phase) => phase.order === 1)?.priceCents === 12000, "A standard price change overwrote a price already shared with the student");
  const sharedCheckout = await request("/api/student/payments", { method: "POST", headers: studentHeaders, body: JSON.stringify({ applicationId: application.id }) });
  assert(sharedCheckout.status === 201, `A shared phase could not be paid (HTTP ${sharedCheckout.status})`);
  assert((await sharedCheckout.json()).payment?.amountCents === 12000, "Checkout did not use the shared price");
  const reshareAfterPayment = await request(`/api/advisor/phases/${encodeURIComponent(hiddenPhase.id)}/share-price`, { method: "POST", headers: advisorHeaders, body: JSON.stringify({ priceCents: 9000 }) });
  assert(reshareAfterPayment.status === 409, "The price could be changed after the student started paying");

  // Each student has their own phases and prices: the advisor edits this application's list only.
  const otherApplicationPhases = (previousOverview.phases ?? []).map(({ id, name, order }) => ({ id, name, order }));
  const before = (await (await request(`/api/advisor/students`, { headers: { cookie: advisorCookie } })).json()).students.find((item) => item.application?.id === application.id).phases.sort((a, b) => a.order - b.order);
  const phasesUrl = `/api/advisor/applications/${encodeURIComponent(application.id)}/phases`;
  const asEdit = (phase, patch = {}) => ({ id: phase.id, name: phase.name, priceCents: phase.priceCents, ...patch });
  const crossSiteEdit = await request(phasesUrl, { method: "PUT", headers: { ...advisorHeaders, origin: "https://evil.example" }, body: JSON.stringify({ phases: before.map((phase) => asEdit(phase)) }) });
  assert(crossSiteEdit.status === 403, "A cross-site phase edit was accepted");
  const studentEdit = await request(phasesUrl, { method: "PUT", headers: studentHeaders, body: JSON.stringify({ phases: before.map((phase) => asEdit(phase)) }) });
  assert(studentEdit.status === 307 || studentEdit.status === 401, "A student reached the phase editor API");
  const removeCurrent = await request(phasesUrl, { method: "PUT", headers: advisorHeaders, body: JSON.stringify({ phases: before.slice(1).map((phase) => asEdit(phase)) }) });
  assert(removeCurrent.status === 409, "The current (paid) phase could be removed");
  const sharedReprice = await request(phasesUrl, { method: "PUT", headers: advisorHeaders, body: JSON.stringify({ phases: before.map((phase, index) => asEdit(phase, index === 0 ? { priceCents: 1 } : {})) }) });
  assert(sharedReprice.status === 409, "A shared or paid price was changed without telling the student");
  const moveBeforeCurrent = await request(phasesUrl, { method: "PUT", headers: advisorHeaders, body: JSON.stringify({ phases: [asEdit(before[2]), asEdit(before[0]), asEdit(before[1]), asEdit(before[3])] }) });
  assert(moveBeforeCurrent.status === 409, "An upcoming phase could jump ahead of the current phase");
  const edited = await request(phasesUrl, { method: "PUT", headers: advisorHeaders, body: JSON.stringify({ phases: [asEdit(before[0]), asEdit(before[2], { name: "Pre-enrolment on Universitaly", priceCents: 25000 }), asEdit(before[1]), { name: "Arrival and housing", priceCents: 9000 }] }) });
  assert(edited.status === 200, `Advisor could not edit this student's phases (HTTP ${edited.status})`);
  const editedPhases = (await edited.json()).phases;
  assert(editedPhases.length === 4 && editedPhases.map((phase) => phase.name).join("|") === [before[0].name, "Pre-enrolment on Universitaly", before[1].name, "Arrival and housing"].join("|"), "The edited phase list was not saved in the new order");
  assert(!editedPhases.some((phase) => phase.id === before[3].id), "The removed phase is still there");
  assert(editedPhases.filter((phase) => phase.status === "CURRENT").length === 1 && editedPhases[0].status === "CURRENT", "Editing phases changed the current phase");
  const studentAfterEdit = await (await request(`/api/student/overview?applicationId=${encodeURIComponent(application.id)}`, { headers: { cookie: studentCookie } })).json();
  assert(studentAfterEdit.phases?.map((phase) => phase.name).includes("Arrival and housing"), "The student does not see their own phase names");
  assert(!JSON.stringify(studentAfterEdit).includes("25000") && !JSON.stringify(studentAfterEdit).includes("9000"), "A price set in the phase editor reached the student before it was shared");
  const otherAfterEdit = await (await request(`/api/student/overview?applicationId=${encodeURIComponent(previousOverview.application?.id ?? "")}`, { headers: { cookie: studentCookie } })).json();
  assert(JSON.stringify((otherAfterEdit.phases ?? []).map(({ id, name, order }) => ({ id, name, order }))) === JSON.stringify(otherApplicationPhases), "Editing one student's phases changed another application");

  const advisorStudents = await (await request("/api/advisor/students", { headers: { cookie: advisorCookie } })).json();
  assert(advisorStudents.students?.some((item) => item.application?.id === application.id), "Advisor cannot see the submitted application");
  const advisorNotifications = await (await request("/api/notifications", { headers: { cookie: advisorCookie } })).json();
  assert(advisorNotifications.notifications?.some((item) => ["New application submitted", "New application"].includes(item.title)), "Advisor was not notified");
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
  console.log("Application flow passed: submission, advisor assignment, standard pricing, hidden prices until shared, checkout guard, notifications, and advisor photo.");
} finally {
  await writeFile(dataFile, originalData);
  if (uploadedAvatarKey && path.basename(uploadedAvatarKey) === uploadedAvatarKey) await unlink(path.join(avatarDirectory, uploadedAvatarKey));
}
