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
const bolognaProgrammes = await request(`/api/programmes?university=${encodeURIComponent("Università degli Studi di Bologna")}`, { headers: { cookie: studentCookie } });
assert(bolognaProgrammes.status === 200, "programme picker list failed");
const bolognaList = (await bolognaProgrammes.json()).programmes ?? [];
assert(bolognaList.length > 100 && bolognaList.every((item) => item.label && item.level), "programme picker list is incomplete");
const fakeProgramme = await request("/api/student/applications", { method: "POST", headers: { cookie: studentCookie, "Content-Type": "application/json", Origin: baseUrl }, body: JSON.stringify({ title: "Smoke programme check", country: "Italy", university: "Università degli Studi di Bologna", applicationDate: "2026-11-27", studyType: "MASTER", programme: "Not a real programme" }) });
assert(fakeProgramme.status === 400, "application accepted a programme the university does not offer");
const studentDocumentsPage = await request("/student/documents", { headers: { cookie: studentCookie } });
const studentDocumentsHtml = await studentDocumentsPage.text();
assert(studentDocumentsHtml.includes(">Upload<") && studentDocumentsHtml.includes("tabs-toolbar") && studentDocumentsHtml.includes("portal-toast-region"), "document upload or toast UI is missing");
assert(!/Proof of funds|Bank statement/i.test(studentDocumentsHtml), "legacy proof-of-funds requirement is still shown");
const studentApplicationShellPage = await request("/student", { headers: { cookie: studentCookie } });
const studentApplicationShellHtml = await studentApplicationShellPage.text();
assert(studentApplicationShellHtml.includes("portal-sidebar-application-menu") && studentApplicationShellHtml.includes("Choose application"), "student application switcher is missing from the sidebar");
assert(studentApplicationShellHtml.includes("destination-strip") && studentApplicationShellHtml.includes("Edit study destination") && studentApplicationShellHtml.includes("University of Bologna"), "student application details are missing from the dashboard");
assert(studentApplicationShellHtml.includes("support-avatar") && studentApplicationShellHtml.includes("user-avatar"), "student support team is missing the advisor avatar");
const destinationsHtml = await (await request("/student/destinations", { headers: { cookie: studentCookie } })).text();
assert(destinationsHtml.includes("uni-row") && destinationsHtml.includes("All of Italy") && destinationsHtml.includes("?view=programmes"), "study destinations list or programme switch is missing");
const finderHtml = await (await request("/student/destinations?view=programmes&q=computer&level=MASTER&language=EN", { headers: { cookie: studentCookie } })).text();
assert(finderHtml.includes("finder-table") && finderHtml.includes("?programme="), "programme finder returned no results");
const profileHtml = await (await request("/student/destinations/universita-degli-studi-di-bologna", { headers: { cookie: studentCookie } })).text();
assert(profileHtml.includes("profile-crumbs") && profileHtml.includes("pager-current"), "university profile is missing its breadcrumb or programme pages");
const studentApplicationsPage = await request("/student/applications", { headers: { cookie: studentCookie } });
assert((await studentApplicationsPage.text()).includes("New application"), "student application list is missing its create action");
const studentApplicationFormPage = await request("/student/applications/new", { headers: { cookie: studentCookie } });
const studentApplicationFormHtml = await studentApplicationFormPage.text();
assert(studentApplicationFormHtml.includes("application-details-form") && studentApplicationFormHtml.includes("new-application-universities") && studentApplicationFormHtml.includes("Type of study"), "student application form is missing study fields");
const invalidNewApplication = await request("/api/student/applications", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ country: "Italy", university: "Not listed", applicationDate: "2026-11-19", studyType: "MASTER" }) });
assert(invalidNewApplication.status === 400, "an unlisted university was accepted");
const crossSiteApplication = await request("/api/student/applications", { method: "POST", headers: { cookie: studentCookie, origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ country: "Italy" }) });
assert(crossSiteApplication.status === 403, "cross-site application submission was accepted");
const studentStandardPhaseEdit = await request("/api/advisor/standard-phases/1", { method: "PATCH", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ priceCents: 1000 }) });
assert(studentStandardPhaseEdit.status === 307 || studentStandardPhaseEdit.status === 401, "student changed standard phase pricing");
const studentAppointmentsPage = await request("/student/appointments", { headers: { cookie: studentCookie } });
const studentAppointmentsHtml = await studentAppointmentsPage.text();
assert(studentAppointmentsHtml.includes("Book a call") && studentAppointmentsHtml.includes("aria-haspopup=\"dialog\""), "appointment page is missing the Book a call dialog");
const studentProfilePage = await request("/profile", { headers: { cookie: studentCookie } });
const studentProfileHtml = await studentProfilePage.text();
assert(studentProfileHtml.includes("profile-photo-form") && studentProfileHtml.includes("profile-settings-form") && studentProfileHtml.includes("Date of birth") && studentProfileHtml.includes(">Password<"), "profile page is missing account fields");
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
const studentApplication = studentOverview.application;
assert(studentApplication?.id, "student overview is missing the selected application");
const jsonHeaders = { cookie: studentCookie, "content-type": "application/json" };
const invalidApplicationCreate = await request("/api/student/applications", { method: "POST", headers: jsonHeaders, body: JSON.stringify({ title: "Smoke test", country: "Italy", university: "Not a real university", applicationDate: "2026-11-19", studyType: "MASTER" }) });
assert(invalidApplicationCreate.status === 400, "student created an application with an unknown university");
const crossSiteApplicationCreate = await request("/api/student/applications", { method: "POST", headers: { ...jsonHeaders, origin: "https://evil.example" }, body: JSON.stringify({ title: "Smoke test" }) });
assert(crossSiteApplicationCreate.status === 403, "cross-site application creation was accepted");
const invalidApplicationDetails = await request(`/api/student/applications/${encodeURIComponent(studentApplication.id)}`, { method: "PATCH", headers: jsonHeaders, body: JSON.stringify({ country: "Italy", university: "University of Bologna", applicationDate: "2026-02-30", studyType: "MASTER" }) });
assert(invalidApplicationDetails.status === 400, "student saved an impossible application date");
const foreignApplicationDetails = await request("/api/student/applications/application-does-not-exist", { method: "PATCH", headers: jsonHeaders, body: JSON.stringify({ country: "Italy", university: "University of Bologna", applicationDate: "2026-11-17", studyType: "MASTER" }) });
assert(foreignApplicationDetails.status === 404, "student edited an application they do not own");
const unknownUniversity = await request(`/api/student/applications/${encodeURIComponent(studentApplication.id)}`, { method: "PATCH", headers: jsonHeaders, body: JSON.stringify({ country: "Italy", university: "Not A Real University", applicationDate: "2026-11-17", studyType: "MASTER" }) });
assert(unknownUniversity.status === 400, "student saved a university that is not on the MUR list");
const newApplicationHtml = await (await request("/student/applications/new", { headers: { cookie: studentCookie } })).text();
assert(newApplicationHtml.includes("university-combobox") || newApplicationHtml.includes("Search by name, city or region"), "new application page is missing the university picker");
const universitySearches = await Promise.all(["Bocconi", "Pegaso", "Cagliari"].map(async (term) => (await (await request(`/api/search?q=${encodeURIComponent(term)}`, { headers: { cookie: studentCookie } })).json()).results ?? []));
assert(universitySearches.every((results) => results.length > 0), "university list is missing public, private or online universities");
if (studentApplication.status !== "COMPLETED" && studentApplication.country && studentApplication.university && studentApplication.applicationDate && studentApplication.studyType) {
  const unchangedDetails = { country: studentApplication.country, university: studentApplication.university, applicationDate: studentApplication.applicationDate.slice(0, 10), studyType: studentApplication.studyType };
  const saveApplicationDetails = await request(`/api/student/applications/${encodeURIComponent(studentApplication.id)}`, { method: "PATCH", headers: jsonHeaders, body: JSON.stringify(unchangedDetails) });
  assert(saveApplicationDetails.status === 200, "student could not save their application details");
}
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
assert(advisorOverviewHtml.includes("portal-tabbar") && advisorOverviewHtml.includes("portal-search"), "portal shell is missing the mobile tab bar or top search");
assert(advisorOverviewHtml.includes("stat-strip") && !advisorOverviewHtml.includes("Workspace features"), "advisor overview is missing the stat strip");
for (const path of ["/advisor", "/advisor/students", "/advisor/phases", "/advisor/payments", "/advisor/documents", "/advisor/appointments", "/advisor/messages", "/advisor/activity", "/notifications", "/profile"]) {
  const page = await request(path, { headers: { cookie: advisorCookie } });
  assert(page.status === 200, `advisor page failed: ${path}`);
}
const advisorStudentProfile = await request("/advisor/students/student-001", { headers: { cookie: advisorCookie } });
const advisorStudentProfileHtml = await advisorStudentProfile.text();
assert(advisorStudentProfile.status === 200 && advisorStudentProfileHtml.includes("student-profile-head") && advisorStudentProfileHtml.includes("Personal details") && advisorStudentProfileHtml.includes("student@studio-italia.local"), "advisor student profile page is missing the student's details");
const advisorUnknownStudentHtml = await (await request("/advisor/students/advisor-001", { headers: { cookie: advisorCookie } })).text();
assert(advisorUnknownStudentHtml.includes("Student not found") && !advisorUnknownStudentHtml.includes("student-profile-head"), "advisor can open a profile of someone who is not their student");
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
const studentPhasePrices = await request("/api/advisor/phase-prices", { headers: { cookie: studentCookie } });
assert(studentPhasePrices.status === 307 || studentPhasePrices.status === 401, "student reached the standard phase prices API");
const phasePricesResponse = await request("/api/advisor/phase-prices", { headers: { cookie: advisorCookie } });
const phasePrices = (await phasePricesResponse.json()).prices ?? [];
assert(phasePricesResponse.status === 200 && phasePrices.length === 4 && phasePrices.every((price) => Number.isInteger(price.priceCents)), "standard phase prices are missing");
const invalidPhasePrices = await request("/api/advisor/phase-prices", { method: "PUT", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ prices: [{ order: 9, priceCents: 100 }] }) });
assert(invalidPhasePrices.status === 400, "an unknown standard phase price was accepted");
const negativePhasePrices = await request("/api/advisor/phase-prices", { method: "PUT", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ prices: [{ order: 1, priceCents: -1 }] }) });
assert(negativePhasePrices.status === 400, "a negative standard phase price was accepted");
const crossSitePhasePrices = await request("/api/advisor/phase-prices", { method: "PUT", headers: { cookie: advisorCookie, origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ prices: phasePrices.map(({ order, priceCents }) => ({ order, priceCents })) }) });
assert(crossSitePhasePrices.status === 403, "cross-site phase price update was accepted");
const unchangedPhasePrices = await request("/api/advisor/phase-prices", { method: "PUT", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ prices: phasePrices.map(({ order, priceCents }) => ({ order, priceCents })) }) });
assert(unchangedPhasePrices.status === 200, "advisor could not save the standard phase prices");
const advisorPhasesPage = await request("/advisor/phases", { headers: { cookie: advisorCookie } });
const advisorPhasesHtml = await advisorPhasesPage.text();
assert(advisorPhasesHtml.includes("phase-management-layout") && advisorPhasesHtml.includes("phase-editor-list") && advisorPhasesHtml.includes("Price (EUR)") && advisorPhasesHtml.includes("New applications will copy this template") && !advisorPhasesHtml.includes("Choose a journey"), "advisor phase management page is missing pricing controls");
assert(advisorPhasesHtml.includes("Add phase") && !advisorPhasesHtml.includes("Application details") && !advisorPhasesHtml.includes("Date of application") && !advisorPhasesHtml.includes("Type of study") && !advisorPhasesHtml.includes(">Phase name<"), "advisor phase workspace shows application details or is missing the add phase control");
const advisorMessagesWorkspacePage = await request("/advisor/messages", { headers: { cookie: advisorCookie } });
const advisorMessagesWorkspaceHtml = await advisorMessagesWorkspacePage.text();
assert(advisorMessagesWorkspaceHtml.includes("messages-workspace") && advisorMessagesWorkspaceHtml.includes("messages-inbox-item") && advisorMessagesWorkspaceHtml.includes("messages-chat-person") && advisorMessagesWorkspaceHtml.includes("message-entry"), "advisor messages workspace is missing conversation or chat avatars");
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
const advisorStudentApplication = await request("/api/student/applications", { method: "POST", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ title: "Advisor attempt" }) });
assert(advisorStudentApplication.status === 307 || advisorStudentApplication.status === 401, "advisor reached the student application API");
const registerPage = await request("/register");
assert(registerPage.status === 200 && (await registerPage.text()).includes("Create your account"), "student registration page is missing");
const weakRegistration = await request("/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Smoke Test", email: "smoke-weak@example.com", password: "short", confirmPassword: "short" }) });
assert(weakRegistration.status === 400, "registration accepted a weak password");
const crossSiteRegistration = await request("/api/auth/register", { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example" }, body: JSON.stringify({ name: "Smoke Test", email: "smoke-cross@example.com", password: "a-long-enough-password", confirmPassword: "a-long-enough-password" }) });
assert(crossSiteRegistration.status === 403, "cross-site registration was accepted");
const duplicateRegistration = await request("/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Smoke Test", email: studentCredentials.email, password: "a-long-enough-password", confirmPassword: "a-long-enough-password" }) });
assert(duplicateRegistration.status === 409, "registration accepted an email that already has an account");
const studentCreatesAccount = await request("/api/advisor/student-accounts", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ name: "Smoke Test", email: "smoke-student@example.com" }) });
assert(studentCreatesAccount.status === 307 || studentCreatesAccount.status === 401, "student reached the advisor account API");
const invalidAdvisorAccount = await request("/api/advisor/student-accounts", { method: "POST", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ name: "Smoke Test", email: "not-an-email" }) });
assert(invalidAdvisorAccount.status === 400, "advisor created an account with an invalid email");
const duplicateAdvisorAccount = await request("/api/advisor/student-accounts", { method: "POST", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ name: "Smoke Test", email: studentCredentials.email }) });
assert(duplicateAdvisorAccount.status === 409, "advisor created a duplicate student account");
const createdAccount = await request("/api/advisor/student-accounts", { method: "POST", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ name: "Giulia Smoketest", email: `smoke-${Date.now()}@example.com` }) });
assert(createdAccount.status === 201, "advisor could not create a student account");
const createdAccountBody = await createdAccount.json();
const createdStudentCookie = await login(createdAccountBody.student.email, createdAccountBody.temporaryPassword);
const forcedChange = await request("/student", { headers: { cookie: createdStudentCookie } });
assert(forcedChange.status === 307 && forcedChange.headers.get("location")?.includes("/change-password"), "student with a temporary password was not sent to choose a new password");
const sameTemporaryPassword = await request("/api/auth/change-password", { method: "POST", headers: { cookie: createdStudentCookie, "content-type": "application/json" }, body: JSON.stringify({ password: createdAccountBody.temporaryPassword }) });
assert(sameTemporaryPassword.status === 400, "student kept the temporary password");
const choseOwnPassword = await request("/api/auth/change-password", { method: "POST", headers: { cookie: createdStudentCookie, "content-type": "application/json" }, body: JSON.stringify({ password: "smoke-own-password-123" }) });
assert(choseOwnPassword.status === 200, "student could not replace the temporary password");
const forgotUnknown = await request("/api/auth/forgot-password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: `nobody-${Date.now()}@example.com` }) });
const forgotKnown = await request("/api/auth/forgot-password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: createdAccountBody.student.email }) });
assert(forgotUnknown.status === 200 && forgotKnown.status === 200 && JSON.stringify(await forgotUnknown.json()) === JSON.stringify(await forgotKnown.json()), "forgot password reveals which emails have an account");
const badResetToken = await request("/api/auth/reset-password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: "x".repeat(43), password: "another-password-123" }) });
assert(badResetToken.status === 400, "reset password accepted an unknown token");
const studentReadsSmtp = await request("/api/it-admin/settings/smtp", { headers: { cookie: studentCookie } });
assert(studentReadsSmtp.status === 307 || studentReadsSmtp.status === 401, "student reached the SMTP settings API");
for (const path of ["/student", "/student/journey", "/student/documents", "/student/appointments"]) {
  const html = await (await request(path, { headers: { cookie: createdStudentCookie } })).text();
  assert(html.includes("Giulia Smoketest"), `${path} does not show the name the advisor entered for a student without an application`);
}
const studentRequestsDocument = await request("/api/advisor/documents", { method: "POST", headers: { cookie: studentCookie, "content-type": "application/json" }, body: JSON.stringify({ applicationId: studentApplication.id, name: "Passport" }) });
assert(studentRequestsDocument.status === 307 || studentRequestsDocument.status === 401, "student reached the advisor document request API");
const invalidDocumentRequest = await request("/api/advisor/documents", { method: "POST", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ applicationId: studentApplication.id, name: "" }) });
assert(invalidDocumentRequest.status === 400, "advisor requested a document without a name");
const foreignDocumentRequest = await request("/api/advisor/documents", { method: "POST", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: JSON.stringify({ applicationId: "application-does-not-exist", name: "Passport" }) });
assert(foreignDocumentRequest.status === 404, "advisor requested a document for an application they do not manage");
const unknownRequestUpload = new FormData();
unknownRequestUpload.append("file", new Blob(["%PDF-1.4\n%%EOF\n"], { type: "application/pdf" }), "request.pdf");
unknownRequestUpload.append("applicationId", studentApplication.id);
unknownRequestUpload.append("documentId", "document-does-not-exist");
const unknownRequestResponse = await request("/api/student/documents/upload", { method: "POST", headers: { cookie: studentCookie }, body: unknownRequestUpload });
assert(unknownRequestResponse.status === 404, "student uploaded against a document request that does not exist");
const advisorMessages = await request("/api/messages", { headers: { cookie: advisorCookie } });
assert(advisorMessages.status === 200, "advisor messages failed");
const advisorConversations = (await advisorMessages.json()).conversations ?? [];
assert(new Set(advisorConversations.map((conversation) => conversation.studentId)).size === advisorConversations.length, "advisor has more than one conversation with the same student");
const advisorPaymentSimulator = await request("/api/student/payments/payment-does-not-exist/complete", { method: "POST", headers: { cookie: advisorCookie } });
assert(advisorPaymentSimulator.status === 307 || advisorPaymentSimulator.status === 401, "advisor reached student payment API");
const advisorStudentPage = await request("/student", { headers: { cookie: advisorCookie } });
assert(advisorStudentPage.status === 307 || advisorStudentPage.status === 401, "advisor accessed student page");
const malformedPhase = await request("/api/advisor/phases/phase-does-not-exist", { method: "PATCH", headers: { cookie: advisorCookie, "content-type": "application/json" }, body: "{bad-json" });
assert(malformedPhase.status === 400, "malformed phase body was not rejected");
const missingMovePhase = await request("/api/advisor/phases/phase-does-not-exist/move", { method: "POST", headers: { cookie: advisorCookie } });
assert(missingMovePhase.status === 404, "phase move endpoint accepted an unknown phase");

console.log("Smoke test passed: health, authentication, roles, protected documents, payment ownership, notifications, and validation.");
