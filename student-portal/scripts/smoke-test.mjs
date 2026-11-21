const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";
const studentCredentials = {
  email: process.env.SMOKE_STUDENT_EMAIL ?? "student@studio-italia.local",
  password: process.env.SMOKE_STUDENT_PASSWORD ?? "student123",
};
const advisorCredentials = {
  email: process.env.SMOKE_ADVISOR_EMAIL ?? "advisor@studio-italia.local",
  password: process.env.SMOKE_ADVISOR_PASSWORD ?? "advisor123",
};

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(path, options = {}) {
  return fetch(`${baseUrl}${path}`, { redirect: "manual", ...options });
}

async function login(email, password) {
  const response = await request("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  assert(response.status === 200, `login failed for ${email}`);
  const setCookie = response.headers.get("set-cookie") ?? "";
  assert(/HttpOnly/i.test(setCookie) && /SameSite=Lax/i.test(setCookie), `secure session cookie flags missing for ${email}`);
  const cookie = setCookie.split(";")[0];
  assert(cookie, `session cookie missing for ${email}`);
  return cookie;
}

const health = await request("/api/health");
assert(health.status === 200, "health check failed");
assert(health.headers.get("cache-control")?.includes("no-store"), "health response is cacheable");
assert(health.headers.get("x-content-type-options") === "nosniff", "security headers are missing");
const healthBody = await health.json();
assert(["disabled", "test", "live"].includes(healthBody.checks?.payments), "health response has an invalid payment mode");
assert(["ready", "blocked", "not-evaluated"].includes(healthBody.checks?.launch), "health response has an invalid launch state");
assert(Array.isArray(healthBody.launchIssues), "health response is missing launch issues");
const notFound = await request("/this-route-does-not-exist");
assert(notFound.status === 404 && (await notFound.text()).includes("Page not found"), "custom not-found page is missing");
const missingStripeSignature = await request("/api/stripe/webhook", { method: "POST", body: "{}" });
assert(missingStripeSignature.status === 400, "Stripe webhook accepted a request without a signature");
const unconfiguredStripe = await request("/api/stripe/webhook", { method: "POST", headers: { "stripe-signature": "test-signature" }, body: "{}" });
assert(unconfiguredStripe.status === 400 || unconfiguredStripe.status === 503, "Stripe webhook did not fail safely");
const malformedLogin = await request("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: "{bad-json" });
assert(malformedLogin.status === 400, "malformed login body was not rejected");
const crossSiteLogin = await request("/api/auth/login", { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example" }, body: JSON.stringify({ email: "student@studio-italia.local", password: "student123" }) });
assert(crossSiteLogin.status === 403, "cross-site login request was not rejected");
const unauthenticatedDownload = await request("/api/documents/document-32d1210a-dc4d-4cd0-b372-8235b43ff373/download");
assert(unauthenticatedDownload.status === 401, "document download is not protected");
const unauthenticatedAvatar = await request("/api/profile/avatar");
assert(unauthenticatedAvatar.status === 401, "profile avatar is not protected");

const studentCookie = await login(studentCredentials.email, studentCredentials.password);
const studentMe = await request("/api/auth/me", { headers: { cookie: studentCookie } });
assert(studentMe.status === 200, "student session check failed");
for (const path of ["/student", "/student/applications", "/student/applications/new", "/student/journey", "/student/documents", "/student/appointments", "/student/payments", "/student/messages", "/notifications", "/profile"]) {
  const page = await request(path, { headers: { cookie: studentCookie } });
  assert(page.status === 200, `student page failed: ${path}`);
}
const studentDocumentsPage = await request("/student/documents", { headers: { cookie: studentCookie } });
const studentDocumentsHtml = await studentDocumentsPage.text();
assert(studentDocumentsHtml.includes("Upload a document") && studentDocumentsHtml.includes("Click here to choose a file") && studentDocumentsHtml.includes("portal-toast-region"), "document upload or toast UI is missing");
assert(!/Proof of funds|Bank statement/i.test(studentDocumentsHtml), "legacy proof-of-funds requirement is still shown");
const studentApplicationShellPage = await request("/student", { headers: { cookie: studentCookie } });
const studentApplicationShellHtml = await studentApplicationShellPage.text();
assert(studentApplicationShellHtml.includes("portal-sidebar-application-menu") && studentApplicationShellHtml.includes("Choose application"), "student application switcher is missing from the sidebar");
assert(studentApplicationShellHtml.includes("application-details-card") && studentApplicationShellHtml.includes("Study destination") && studentApplicationShellHtml.includes("University of Bologna"), "student application details are missing from the dashboard");
assert(studentApplicationShellHtml.includes("support-avatar") && studentApplicationShellHtml.includes("user-avatar"), "student support team is missing the advisor avatar");
const studentApplicationsPage = await request("/student/applications", { headers: { cookie: studentCookie } });
assert((await studentApplicationsPage.text()).includes("Start an application"), "student application list is missing its create action");
const studentApplicationFormPage = await request("/student/applications/new", { headers: { cookie: studentCookie } });
const studentApplicationFormHtml = await studentApplicationFormPage.text();
assert(studentApplicationFormHtml.includes("student-application-form") && studentApplicationFormHtml.includes("new-application-universities") && studentApplicationFormHtml.includes("Type of study"), "student application form is missing study fields");
const invalidNewApplication = await request("/api/student/applications", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ country: "Italy", university: "Not listed", applicationDate: "2026-11-19", studyType: "MASTER" }) });
assert(invalidNewApplication.status === 400, "an unlisted university was accepted");
const crossSiteApplication = await request("/api/student/applications", { method: "POST", headers: { cookie: studentCookie, origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ country: "Italy" }) });
assert(crossSiteApplication.status === 403, "cross-site application submission was accepted");
const studentStandardPhaseEdit = await request("/api/advisor/standard-phases/1", { method: "PATCH", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ priceCents: 1000 }) });
assert(studentStandardPhaseEdit.status === 307 || studentStandardPhaseEdit.status === 401, "student changed standard phase pricing");
const studentAppointmentsPage = await request("/student/appointments", { headers: { cookie: studentCookie } });
const studentAppointmentsHtml = await studentAppointmentsPage.text();
assert(studentAppointmentsHtml.includes("Next month") && studentAppointmentsHtml.includes("30-minute slots") && studentAppointmentsHtml.includes("09:00") && studentAppointmentsHtml.includes("17:30"), "appointment calendar is missing month pagination or the full 30-minute schedule");
const studentProfilePage = await request("/profile", { headers: { cookie: studentCookie } });
const studentProfileHtml = await studentProfilePage.text();
assert(studentProfileHtml.includes("profile-photo-form") && studentProfileHtml.includes("profile-settings-form") && studentProfileHtml.includes("Date of birth") && studentProfileHtml.includes("Password change"), "profile page is missing account fields");
const invalidProfile = await request("/api/profile", { method: "PATCH", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ name: "A", dateOfBirth: "", city: "", phone: "" }) });
assert(invalidProfile.status === 400, "invalid profile data was accepted");
const wrongPasswordChange = await request("/api/profile", { method: "PATCH", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ name: "Amina Mohammed", dateOfBirth: "", city: "", phone: "", currentPassword: "wrong-password", newPassword: "new-password-123", confirmPassword: "new-password-123" }) });
assert(wrongPasswordChange.status === 401, "profile password change did not verify the current password");
const crossSiteProfile = await request("/api/profile", { method: "PATCH", headers: { cookie: studentCookie, origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ name: "Amina Mohammed" }) });
assert(crossSiteProfile.status === 403, "cross-site profile update was not rejected");
const studentMessages = await request("/api/messages", { headers: { cookie: studentCookie } });
assert(studentMessages.status === 200, "student messages failed");
const studentMessagesBody = await studentMessages.json();
const studentMessagesPage = await request("/student/messages", { headers: { cookie: studentCookie } });
const studentMessagesHtml = await studentMessagesPage.text();
assert(studentMessagesHtml.includes("student-message-heading") && studentMessagesHtml.includes("user-avatar"), "student chat is missing the advisor avatar");
if (studentMessagesBody.messages?.length) assert(studentMessagesHtml.includes("message-entry-avatar"), "student messages are missing sender avatars");
const invalidMessage = await request("/api/messages", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ body: "" }) });
assert(invalidMessage.status === 400, "empty message was accepted");
const crossSiteMessage = await request("/api/messages", { method: "POST", headers: { cookie: studentCookie, origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ body: "Hello" }) });
assert(crossSiteMessage.status === 403, "cross-site message request was not rejected");
const studentNotifications = await request("/api/notifications", { headers: { cookie: studentCookie } });
assert(studentNotifications.status === 200, "student notifications failed");
const studentOverviewResponse = await request("/api/student/overview", { headers: { cookie: studentCookie } });
assert(studentOverviewResponse.status === 200, "student overview failed");
const studentOverview = await studentOverviewResponse.json();
const storedDocument = studentOverview.documents?.find((document) => document.storageKey);
const documentId = storedDocument?.id ?? "document-does-not-exist";
const crossSiteDocumentDelete = await request(`/api/student/documents/${documentId}`, { method: "DELETE", headers: { cookie: studentCookie, origin: "https://evil.example" } });
assert(crossSiteDocumentDelete.status === 403, "cross-site document delete was not rejected");
const missingDocumentDelete = await request("/api/student/documents/document-does-not-exist", { method: "DELETE", headers: { cookie: studentCookie } });
assert(missingDocumentDelete.status === 404, "unknown document delete was accepted");
const mismatchedUpload = new FormData();
mismatchedUpload.append("file", new Blob(["not a pdf"], { type: "application/pdf" }), "fake.pdf");
const invalidDocument = await request("/api/student/documents/upload", { method: "POST", headers: { cookie: studentCookie }, body: mismatchedUpload });
assert(invalidDocument.status === 415, "document signature validation failed");
const studentDocument = await request(`/api/documents/${documentId}/download`, { headers: { cookie: studentCookie } });
assert(storedDocument ? studentDocument.status === 200 : studentDocument.status === 404, "student document access failed");
assert(studentDocument.headers.get("cache-control")?.includes("no-store"), "document response is cacheable");
const studentPaymentRecords = await request("/api/student/payments", { headers: { cookie: studentCookie } });
assert(studentPaymentRecords.status === 200, "student payment records failed");
const paidPayment = (await studentPaymentRecords.json()).payments?.find((payment) => payment.status === "PAID");
const invalidAppointment = await request("/api/student/appointments", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ startsAt: "not-a-date", endsAt: "not-a-date" }) });
assert(invalidAppointment.status === 400, "appointment validation failed");
const malformedAppointment = await request("/api/student/appointments", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: "{bad-json" });
assert(malformedAppointment.status === 400, "malformed appointment body was not rejected");
const futureDay = new Date();
futureDay.setUTCDate(futureDay.getUTCDate() + 7);
while ([0, 6].includes(futureDay.getUTCDay())) futureDay.setUTCDate(futureDay.getUTCDate() + 1);
const futureDateKey = futureDay.toISOString().slice(0, 10);
const romeOffset = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", timeZoneName: "longOffset" }).formatToParts(futureDay).find((part) => part.type === "timeZoneName")?.value.replace("GMT", "") ?? "+01:00";
const futureTime = (time) => `${futureDateKey}T${time}:00${romeOffset}`;
const invalidDurationAppointment = await request("/api/student/appointments", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ startsAt: futureTime("10:00"), endsAt: futureTime("11:00") }) });
assert(invalidDurationAppointment.status === 400, "appointment duration validation failed");
const unpublishedAppointmentSlot = await request("/api/student/appointments", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ startsAt: futureTime("09:15"), endsAt: futureTime("09:45") }) });
assert(unpublishedAppointmentSlot.status === 400, "unpublished appointment slot was accepted");
const afterHoursAppointmentSlot = await request("/api/student/appointments", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ startsAt: futureTime("18:00"), endsAt: futureTime("18:30") }) });
assert(afterHoursAppointmentSlot.status === 400, "after-hours appointment slot was accepted");
const blockedAppointmentSlot = await request("/api/student/appointments", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ startsAt: "2026-11-20T10:30:00+01:00", endsAt: "2026-11-20T11:00:00+01:00" }) });
assert(blockedAppointmentSlot.status === (new Date("2026-11-20T10:30:00+01:00") > new Date() ? 409 : 400), "fixture appointment was not blocked or rejected once in the past");
const studentAdvisorAccess = await request("/api/advisor/students", { headers: { cookie: studentCookie } });
assert(studentAdvisorAccess.status === 307 || studentAdvisorAccess.status === 401, "student accessed advisor API");
const studentAdvisorPage = await request("/advisor", { headers: { cookie: studentCookie } });
assert(studentAdvisorPage.status === 307 || studentAdvisorPage.status === 401, "student accessed advisor page");

const advisorCookie = await login(advisorCredentials.email, advisorCredentials.password);
const advisorPage = await request("/advisor", { headers: { cookie: advisorCookie } });
assert(advisorPage.status === 200, "advisor page failed");
const advisorOverviewHtml = await advisorPage.text();
assert(advisorOverviewHtml.includes("mobile-menu-toggle") && advisorOverviewHtml.includes("mobile-portal-navigation"), "portal shell is missing mobile navigation controls");
assert(advisorOverviewHtml.includes("advisor-quick-link") && !advisorOverviewHtml.includes("Workspace features"), "advisor quick access is missing the icon grid");
for (const path of ["/advisor", "/advisor/students", "/advisor/phases", "/advisor/payments", "/advisor/documents", "/advisor/appointments", "/advisor/messages", "/advisor/activity", "/notifications", "/profile"]) {
  const page = await request(path, { headers: { cookie: advisorCookie } });
  assert(page.status === 200, `advisor page failed: ${path}`);
}
const advisorKanbanPage = await request("/advisor/students", { headers: { cookie: advisorCookie } });
const advisorKanbanHtml = await advisorKanbanPage.text();
assert(advisorKanbanHtml.includes("student-kanban-board"), "advisor student page is missing the Kanban board");
assert(!advisorKanbanHtml.includes("kanban-move-select"), "advisor Kanban still exposes the phase dropdown");
assert(!advisorKanbanHtml.includes("NEW APPLICATION") && !advisorKanbanHtml.includes("Set up a student journey"), "advisor student page still shows the new application section");
assert(advisorKanbanHtml.includes("left and right arrow keys"), "advisor Kanban is missing keyboard phase movement guidance");
const advisorPaymentsPage = await request("/advisor/payments", { headers: { cookie: advisorCookie } });
assert((await advisorPaymentsPage.text()).includes("Student payments"), "advisor payment management view is missing");
const invalidPaymentEdit = await request("/api/advisor/payments/payment-does-not-exist", { method: "PATCH", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ amountCents: -1, advisorNote: "" }) });
assert(invalidPaymentEdit.status === 400, "invalid payment amount was accepted");
const missingPaymentDelete = await request("/api/advisor/payments/payment-does-not-exist", { method: "DELETE", headers: { cookie: advisorCookie } });
assert(missingPaymentDelete.status === 404, "unknown payment delete was accepted");
const crossSitePaymentDelete = await request("/api/advisor/payments/payment-does-not-exist", { method: "DELETE", headers: { cookie: advisorCookie, origin: "https://evil.example" } });
assert(crossSitePaymentDelete.status === 403, "cross-site payment delete was not rejected");
if (paidPayment) {
  const paidEdit = await request(`/api/advisor/payments/${paidPayment.id}`, { method: "PATCH", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ amountCents: paidPayment.amountCents, advisorNote: "" }) });
  const paidDelete = await request(`/api/advisor/payments/${paidPayment.id}`, { method: "DELETE", headers: { cookie: advisorCookie } });
  assert(paidEdit.status === 409 && paidDelete.status === 409, "confirmed payment was editable or deletable");
}
const advisorPhasesPage = await request("/advisor/phases", { headers: { cookie: advisorCookie } });
const advisorPhasesHtml = await advisorPhasesPage.text();
assert(advisorPhasesHtml.includes("phase-editor-list") && advisorPhasesHtml.includes("Price (EUR)") && advisorPhasesHtml.includes("Standard phases"), "advisor phase management page is missing global pricing controls");
assert(!advisorPhasesHtml.includes("Choose a journey") && !advisorPhasesHtml.includes("Changes apply to this application only") && !advisorPhasesHtml.includes("Phase names and order are standard for every application"), "advisor phase workspace still shows application-specific controls or the removed guidance");
const invalidStandardPrice = await request("/api/advisor/standard-phases/1", { method: "PATCH", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ priceCents: -1 }) });
assert(invalidStandardPrice.status === 400, "invalid standard phase price was accepted");
const crossSiteStandardPrice = await request("/api/advisor/standard-phases/1", { method: "PATCH", headers: { cookie: advisorCookie, origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ priceCents: 1000 }) });
assert(crossSiteStandardPrice.status === 403, "cross-site standard phase price update was accepted");
const advisorMessagesWorkspacePage = await request("/advisor/messages", { headers: { cookie: advisorCookie } });
const advisorMessagesWorkspaceHtml = await advisorMessagesWorkspacePage.text();
assert(advisorMessagesWorkspaceHtml.includes("messages-workspace") && advisorMessagesWorkspaceHtml.includes("Student conversations") && advisorMessagesWorkspaceHtml.includes("messages-inbox-item") && advisorMessagesWorkspaceHtml.includes("messages-chat-person") && advisorMessagesWorkspaceHtml.includes("message-entry-avatar"), "advisor messages workspace is missing conversation or chat avatars");
const advisorCalendarPage = await request("/advisor/appointments", { headers: { cookie: advisorCookie } });
const advisorCalendarHtml = await advisorCalendarPage.text();
assert(advisorCalendarHtml.includes("advisor-calendar-grid") || advisorCalendarHtml.includes("No upcoming appointments"), "advisor appointments page is missing the calendar or empty state");
const advisorStudents = await request("/api/advisor/students", { headers: { cookie: advisorCookie } });
assert(advisorStudents.status === 200, "advisor students API failed");
const advisorStudentsBody = await advisorStudents.json();
for (const student of advisorStudentsBody.students ?? []) assert((student.phases ?? []).filter((phase) => phase.status === "CURRENT").length <= 1, "an application has multiple current phases");
const activePhase = (advisorStudentsBody.students ?? []).flatMap((student) => student.phases ?? []).find((phase) => phase.status === "CURRENT");
if (activePhase) {
  const lockActivePhase = await request(`/api/advisor/phases/${activePhase.id}`, { method: "PATCH", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ status: "LOCKED" }) });
  assert(lockActivePhase.status === 409, "the active phase could be removed without a replacement");
}
const advisorStudentSetup = await request("/api/advisor/students", { method: "POST", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ studentId: "student-001" }) });
assert(advisorStudentSetup.status === 405, "advisor can still create an application");
const advisorApplicationSubmit = await request("/api/student/applications", { method: "POST", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ country: "Italy", university: "University of Bologna", applicationDate: "2026-11-19", studyType: "MASTER" }) });
assert(advisorApplicationSubmit.status === 307 || advisorApplicationSubmit.status === 401, "advisor submitted a student application");
const advisorApplicationDetails = await request("/api/advisor/applications/application-001", { method: "PATCH", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ country: "Italy" }) });
assert(advisorApplicationDetails.status === 404, "advisor can still edit application details");
const advisorMessages = await request("/api/messages", { headers: { cookie: advisorCookie } });
assert(advisorMessages.status === 200, "advisor messages failed");
const advisorPaymentSimulator = await request("/api/student/payments/payment-does-not-exist/complete", { method: "POST", headers: { cookie: advisorCookie } });
assert(advisorPaymentSimulator.status === 307 || advisorPaymentSimulator.status === 401, "advisor reached student payment API");
const advisorStudentPage = await request("/student", { headers: { cookie: advisorCookie } });
assert(advisorStudentPage.status === 307 || advisorStudentPage.status === 401, "advisor accessed student page");
const malformedPhase = await request("/api/advisor/phases/phase-does-not-exist", { method: "PATCH", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: "{bad-json" });
assert(malformedPhase.status === 400, "malformed phase body was not rejected");
const missingMovePhase = await request("/api/advisor/phases/phase-does-not-exist/move", { method: "POST", headers: { cookie: advisorCookie } });
assert(missingMovePhase.status === 404, "phase move endpoint accepted an unknown phase");

console.log("Smoke test passed: health, authentication, roles, protected documents, payment ownership, notifications, and validation.");
