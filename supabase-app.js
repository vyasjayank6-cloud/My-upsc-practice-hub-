import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const bucket = "upsc-edge-private-pdfs";
const maxBytes = 25 * 1024 * 1024;
const $ = (id) => document.getElementById(id);
const authPanel = $("auth-panel");
const accountPanel = $("account-panel");
const form = $("document-form");
const documentsPanel = $("documents-panel");
let user = null;

function status(id, message, error = false) {
  const element = $(id);
  if (!element) return;
  element.textContent = message;
  element.style.color = error ? "var(--danger)" : "var(--muted)";
}
function sizeLabel(bytes) {
  return bytes < 1048576
    ? Math.round(bytes / 1024) + " KB"
    : (bytes / 1048576).toFixed(1) + " MB";
}
async function validatePdf(file) {
  if (!file) return "Choose a PDF file.";
  if (!file.size) return "The selected file is empty.";
  if (file.size > maxBytes) return "Each PDF must be no larger than 25 MiB.";
  const signature = String.fromCharCode(
    ...new Uint8Array(await file.slice(0, 5).arrayBuffer()),
  );
  return signature === "%PDF-" ? "" : "The selected file is not a valid PDF.";
}
function cleanName(name) {
  return (
    name
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(-100) || "document.pdf"
  );
}
async function loadDocuments() {
  if (!user) return;
  const list = $("documents-list");
  list.replaceChildren();
  status("documents-status", "Loading saved documents…");
  const { data, error } = await supabase
    .from("test_documents")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    status(
      "documents-status",
      "Could not load documents: " + error.message,
      true,
    );
    return;
  }
  if (!data.length) {
    const empty = document.createElement("p");
    empty.className = "hint";
    empty.textContent = "No documents uploaded yet.";
    list.append(empty);
  }
  for (const doc of data) {
    const row = document.createElement("div");
    row.className = "document";
    const details = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = doc.test_title;
    const meta = document.createElement("p");
    meta.className = "hint";
    meta.textContent = [doc.exam, doc.exam_year, doc.subject, doc.status]
      .filter(Boolean)
      .join(" · ");
    details.append(title, meta);
    const actions = document.createElement("div");
    actions.className = "actions";
    for (const [label, path] of [
      ["Question PDF", doc.question_pdf_path],
      ["Solution PDF", doc.solution_pdf_path],
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary";
      button.textContent = label;
      button.addEventListener("click", async () => {
        button.disabled = true;
        const { data: signed, error: signedError } = await supabase.storage
          .from(bucket)
          .createSignedUrl(path, 60);
        button.disabled = false;
        if (signedError) {
          status("documents-status", signedError.message, true);
          return;
        }
        window.open(signed.signedUrl, "_blank", "noopener");
      });
      actions.append(button);
    }
    const extract = document.createElement("button");
    extract.type = "button";
    extract.className = "secondary";
    extract.textContent = "Extract questions";
    extract.addEventListener("click", async () => {
      extract.disabled = true;
      status("documents-status", "Reading both PDFs and extracting questions…");
      const { data: extraction, error: extractionError } =
        await supabase.functions.invoke("extract-test", {
          body: { documentId: doc.id },
        });
      extract.disabled = false;
      if (extractionError || extraction?.error) {
        let detail =
          extraction?.detail || extraction?.error || extractionError?.message;
        if (extractionError?.context) {
          try {
            const responseBody = await extractionError.context.clone().json();
            detail = [
              responseBody.error,
              responseBody.stage ? "Stage: " + responseBody.stage : "",
              responseBody.detail,
              responseBody.code ? "Code: " + responseBody.code : "",
              extractionError.context.status
                ? "HTTP " + extractionError.context.status
                : "",
            ]
              .filter(Boolean)
              .join(" — ");
          } catch {
            // Keep the SDK message when the response body is not JSON.
          }
        }
        status("documents-status", "Extraction failed: " + detail, true);
        return;
      }
      $("review-document-id").value = doc.id;
      $("review-json").value = JSON.stringify(extraction.questions, null, 2);
      $("review-count").textContent =
        extraction.questionCount +
        " questions extracted. All questions remain unapproved until you review them.";
      $("review-panel").classList.remove("hidden");
      $("review-panel").scrollIntoView({ behavior: "smooth", block: "start" });
      status(
        "documents-status",
        "Extraction saved. Review each question and answer before approval.",
      );
    });
    actions.append(extract);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "secondary";
    remove.textContent = "Delete";
    remove.addEventListener("click", async () => {
      if (!confirm("Delete this test and both PDFs? This cannot be undone."))
        return;
      remove.disabled = true;
      const { error: fileError } = await supabase.storage
        .from(bucket)
        .remove([doc.question_pdf_path, doc.solution_pdf_path]);
      if (fileError) {
        remove.disabled = false;
        status("documents-status", fileError.message, true);
        return;
      }
      const { error: rowError } = await supabase
        .from("test_documents")
        .delete()
        .eq("id", doc.id);
      if (rowError) {
        remove.disabled = false;
        status(
          "documents-status",
          "PDFs deleted, but metadata deletion failed: " + rowError.message,
          true,
        );
        return;
      }
      await loadDocuments();
    });
    actions.append(remove);
    row.append(details, actions);
    list.append(row);
  }
  status("documents-status", data.length + " saved document(s).");
}
async function applySession(session) {
  user = session?.user || null;
  const signedIn = Boolean(user);
  authPanel.classList.toggle("hidden", signedIn);
  accountPanel.classList.toggle("hidden", !signedIn);
  form.classList.toggle("hidden", !signedIn);
  documentsPanel.classList.toggle("hidden", !signedIn);
  if (signedIn) {
    $("account-email").textContent = "Signed in as " + user.email;
    await loadDocuments();
  }
}
$("sign-in").addEventListener("click", async () => {
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;
  if (!email || !password)
    return status("auth-status", "Enter your email and password.", true);
  $("sign-in").disabled = true;
  status("auth-status", "Signing in…");
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  $("sign-in").disabled = false;
  if (error) return status("auth-status", error.message, true);
  status("auth-status", "Signed in.");
  await applySession(data.session);
});
$("sign-up").addEventListener("click", async () => {
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;
  if (!email || password.length < 8)
    return status(
      "auth-status",
      "Enter a valid email and a password of at least 8 characters.",
      true,
    );
  $("sign-up").disabled = true;
  status("auth-status", "Creating account…");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo:
        "https://vyasjayank6-cloud.github.io/upsc-edge/upload.html",
    },
  });
  $("sign-up").disabled = false;
  if (error) return status("auth-status", error.message, true);
  if (data.session) {
    status("auth-status", "Account created.");
    await applySession(data.session);
  } else
    status(
      "auth-status",
      "Account created. Check your email and confirm your address, then return here to sign in.",
    );
});
$("sign-out").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) return status("auth-status", error.message, true);
  await applySession(null);
  status("auth-status", "Signed out.");
});
$("refresh-documents").addEventListener("click", loadDocuments);
$("save-review").addEventListener("click", async () => {
  let questions;
  try {
    questions = JSON.parse($("review-json").value);
    if (!Array.isArray(questions)) {
      throw new Error("Expected a JSON array of questions.");
    }
    for (const question of questions) {
      if (
        !question.question ||
        !Array.isArray(question.options) ||
        !question.options.length
      ) {
        throw new Error(
          "Each question needs question text and at least one option.",
        );
      }
      question.approved = false;
      if (!question.correct_answer || question.review_required) {
        question.review_required = true;
      }
    }
  } catch (error) {
    return status(
      "review-status",
      "Please correct the question data: " + error.message,
      true,
    );
  }
  const documentId = $("review-document-id").value;
  const { error } = await supabase
    .from("test_extractions")
    .update({
      questions,
      extraction_status: "review_required",
      updated_at: new Date().toISOString(),
    })
    .eq("document_id", documentId);
  if (error) return status("review-status", error.message, true);
  status(
    "review-status",
    "Your corrections are saved. Questions are still unapproved; approval controls will be added next.",
  );
});
$("question-pdf").addEventListener("change", () => {
  const f = $("question-pdf").files[0];
  $("question-meta").textContent = f
    ? f.name + " · " + sizeLabel(f.size)
    : "No question paper selected.";
});
$("solution-pdf").addEventListener("change", () => {
  const f = $("solution-pdf").files[0];
  $("solution-meta").textContent = f
    ? f.name + " · " + sizeLabel(f.size)
    : "No solution selected.";
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!user) return status("upload-status", "Sign in before uploading.", true);
  const exam = $("exam").value,
    subject = $("subject").value.trim(),
    title = $("test-title").value.trim();
  const question = $("question-pdf").files[0],
    solution = $("solution-pdf").files[0];
  if (!exam || !subject || !title)
    return status(
      "upload-status",
      "Complete examination, subject and test name.",
      true,
    );
  const qError = await validatePdf(question),
    sError = await validatePdf(solution);
  if (qError || sError)
    return status(
      "upload-status",
      [qError && "Question paper: " + qError, sError && "Solution: " + sError]
        .filter(Boolean)
        .join(" "),
      true,
    );
  const button = $("upload-button");
  button.disabled = true;
  const id = crypto.randomUUID();
  const qPath = user.id + "/" + id + "/question-" + cleanName(question.name);
  const sPath = user.id + "/" + id + "/solution-" + cleanName(solution.name);
  const uploaded = [];
  try {
    status("upload-status", "Uploading question paper…");
    let result = await supabase.storage.from(bucket).upload(qPath, question, {
      contentType: "application/pdf",
      upsert: false,
    });
    if (result.error) throw result.error;
    uploaded.push(qPath);
    status("upload-status", "Uploading solution PDF…");
    result = await supabase.storage.from(bucket).upload(sPath, solution, {
      contentType: "application/pdf",
      upsert: false,
    });
    if (result.error) throw result.error;
    uploaded.push(sPath);
    status("upload-status", "Saving test details…");
    result = await supabase.from("test_documents").insert({
      id,
      user_id: user.id,
      exam,
      exam_year: $("year").value ? Number($("year").value) : null,
      subject,
      test_title: title,
      notes: $("notes").value.trim() || null,
      question_pdf_path: qPath,
      question_pdf_name: question.name,
      question_pdf_size: question.size,
      solution_pdf_path: sPath,
      solution_pdf_name: solution.name,
      solution_pdf_size: solution.size,
      status: "uploaded",
    });
    if (result.error) throw result.error;
    form.reset();
    $("question-meta").textContent = "No question paper selected.";
    $("solution-meta").textContent = "No solution selected.";
    status(
      "upload-status",
      "Upload complete. Both PDFs and test details are saved privately.",
    );
    await loadDocuments();
  } catch (error) {
    if (uploaded.length) {
      const cleanup = await supabase.storage.from(bucket).remove(uploaded);
      status(
        "upload-status",
        cleanup.error
          ? "Upload failed: " +
              error.message +
              ". Cleanup also failed: " +
              cleanup.error.message
          : "Upload failed: " +
              error.message +
              ". Partial files were cleaned up; retry is safe.",
        true,
      );
    } else status("upload-status", "Upload failed: " + error.message, true);
  } finally {
    button.disabled = false;
  }
});
supabase.auth.onAuthStateChange((_event, session) =>
  queueMicrotask(() => applySession(session)),
);
const {
  data: { session },
  error,
} = await supabase.auth.getSession();
if (error) status("auth-status", error.message, true);
await applySession(session);
