import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://vyasjayank6-cloud.github.io",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// Supabase's current Edge Runtime exposes named API keys as JSON maps.
// Keep legacy fallbacks so older projects continue to work.
function readDefaultKey(mapName: string, legacyName: string): string {
  const keyMap = Deno.env.get(mapName);
  if (keyMap) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(keyMap);
    } catch {
      throw new Error(`${mapName} is not valid JSON.`);
    }
    const key = parsed.default;
    if (typeof key !== "string" || !key) {
      throw new Error(`${mapName} does not contain the default key.`);
    }
    return key;
  }
  return Deno.env.get(legacyName) ?? "";
}

function errorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" && code ? code : undefined;
  }
  return undefined;
}

async function uploadToOpenAI(
  apiKey: string,
  fileName: string,
  bytes: ArrayBuffer,
) {
  const form = new FormData();
  form.append("purpose", "user_data");
  form.append("file", new Blob([bytes], { type: "application/pdf" }), fileName);
  const response = await fetch("https://api.openai.com/v1/files", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  const payload = await response.json();
  if (!response.ok) {
    throw Object.assign(
      new Error(
        payload.error?.message ?? "Could not send PDF for extraction.",
      ),
      { code: payload.error?.code ?? `OPENAI_FILE_HTTP_${response.status}` },
    );
  }
  return payload.id as string;
}

async function deleteOpenAIFile(apiKey: string, fileId: string) {
  try {
    const response = await fetch(`https://api.openai.com/v1/files/${fileId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!response.ok) {
      console.warn(
        "Temporary OpenAI file cleanup returned status:",
        response.status,
      );
    }
  } catch (error) {
    console.warn("Temporary OpenAI file cleanup failed:", error);
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "Sign in required." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  let anonKey: string;
  let serviceKey: string;
  try {
    anonKey = readDefaultKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
    serviceKey = readDefaultKey(
      "SUPABASE_SECRET_KEYS",
      "SUPABASE_SERVICE_ROLE_KEY",
    );
  } catch (error) {
    return json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Supabase keys are misconfigured.",
        code: "SUPABASE_KEY_CONFIGURATION_ERROR",
      },
      503,
    );
  }
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json(
      {
        error:
          "Supabase runtime keys are missing. Check the default publishable and secret keys in Edge Function runtime settings.",
        code: "SUPABASE_RUNTIME_KEYS_MISSING",
      },
      503,
    );
  }
  if (!openAiKey) {
    return json(
      {
        error:
          "AI service is not configured. Add OPENAI_API_KEY to Supabase Edge Function secrets.",
        code: "OPENAI_API_KEY_MISSING",
      },
      503,
    );
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser();
  if (authError || !userData.user)
    return json(
      {
        error: "Your session is invalid. Sign in again.",
        code: "USER_SESSION_INVALID",
        detail: authError?.message,
      },
      401,
    );

  let documentId: string;
  try {
    ({ documentId } = await request.json());
  } catch {
    return json(
      { error: "Send a valid documentId.", code: "INVALID_REQUEST_BODY" },
      400,
    );
  }
  if (!documentId || !/^[0-9a-f-]{36}$/i.test(documentId)) {
    return json(
      { error: "A valid documentId is required.", code: "INVALID_DOCUMENT_ID" },
      400,
    );
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: doc, error: docError } = await admin
    .from("test_documents")
    .select("*")
    .eq("id", documentId)
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (docError) {
    console.error("Document lookup failed:", docError.message, docError.code);
    return json(
      {
        error: "Could not look up the saved test document.",
        detail: docError.message,
        code: docError.code || "DOCUMENT_LOOKUP_FAILED",
        stage: "document_lookup",
      },
      500,
    );
  }
  if (!doc) {
    console.warn("Document lookup returned no row for authenticated user.");
    return json(
      {
        error: "Saved test document was not found for this signed-in account.",
        code: "DOCUMENT_NOT_FOUND",
        stage: "document_lookup",
      },
      404,
    );
  }

  const openAiFileIds: string[] = [];
  let stage = "pdf_download";
  try {
    const bucket = admin.storage.from("upsc-edge-private-pdfs");
    const [questionResult, solutionResult] = await Promise.all([
      bucket.download(doc.question_pdf_path),
      bucket.download(doc.solution_pdf_path),
    ]);
    if (questionResult.error) throw questionResult.error;
    if (solutionResult.error) throw solutionResult.error;
    stage = "openai_file_upload";
    const questionFileId = await uploadToOpenAI(
      openAiKey,
      doc.question_pdf_name,
      await questionResult.data.arrayBuffer(),
    );
    openAiFileIds.push(questionFileId);
    const solutionFileId = await uploadToOpenAI(
      openAiKey,
      doc.solution_pdf_name,
      await solutionResult.data.arrayBuffer(),
    );
    openAiFileIds.push(solutionFileId);

    const prompt = `Extract every multiple-choice question from the QUESTION PAPER PDF. Use the SOLUTION PDF as the primary and authoritative source for answer keys and explanations. Do not invent missing information. Return JSON only with this shape:
{"questions":[{"number":"1","question":"full question text","options":[{"label":"A","text":"option text"},{"label":"B","text":"option text"}],"subject":"subject if supported, otherwise Unclassified","topic":"topic if supported, otherwise Unclassified","correct_answer":"option label or null","answer_source":"solution_pdf|not_found|ambiguous","explanation":"explanation faithfully summarised from solution PDF or empty string","difficulty":"easy|moderate|difficult|uncertain","nature":"factual|conceptual|application|uncertain","review_required":true,"review_reason":"brief reason or empty string"}]}
Include all options exactly, preserve question numbering, and do not create questions from headers/instructions. Set review_required true whenever the answer is absent, ambiguous, conflicting, or the scan is unreadable. Do not label AI inference as source content. Test title: ${doc.test_title}; exam: ${doc.exam}; subject metadata: ${doc.subject}.`;

    stage = "openai_response";
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: prompt },
              { type: "input_file", file_id: questionFileId },
              { type: "input_file", file_id: solutionFileId },
            ],
          },
        ],
        text: { format: { type: "json_object" } },
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      throw Object.assign(
        new Error(result.error?.message ?? "AI extraction failed."),
        { code: result.error?.code ?? `OPENAI_HTTP_${response.status}` },
      );
    }
    const outputText = result.output
      ?.flatMap((item: any) => item.content ?? [])
      .find((part: any) => part.type === "output_text")?.text;
    if (!outputText)
      throw new Error("AI returned no structured question data.");
    const parsed = JSON.parse(outputText);
    if (!Array.isArray(parsed.questions))
      throw new Error("AI response did not contain a questions array.");

    const questions = parsed.questions.map((question: any, index: number) => ({
      id: crypto.randomUUID(),
      number: String(question.number ?? index + 1),
      question: String(question.question ?? ""),
      options: Array.isArray(question.options) ? question.options : [],
      subject: String(question.subject ?? "Unclassified"),
      topic: String(question.topic ?? "Unclassified"),
      correct_answer: question.correct_answer ?? null,
      answer_source: ["solution_pdf", "not_found", "ambiguous"].includes(
        question.answer_source,
      )
        ? question.answer_source
        : "ambiguous",
      explanation: String(question.explanation ?? ""),
      difficulty: ["easy", "moderate", "difficult", "uncertain"].includes(
        question.difficulty,
      )
        ? question.difficulty
        : "uncertain",
      nature: ["factual", "conceptual", "application", "uncertain"].includes(
        question.nature,
      )
        ? question.nature
        : "uncertain",
      review_required:
        question.review_required !== false || !question.correct_answer,
      review_reason: String(question.review_reason ?? ""),
      approved: false,
    }));

    stage = "save_extraction";
    const { error: saveError } = await admin.from("test_extractions").upsert(
      {
        document_id: documentId,
        user_id: userData.user.id,
        questions,
        extraction_status: "review_required",
        model: "gpt-4.1-mini",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "document_id" },
    );
    if (saveError) throw saveError;
    const { error: statusError } = await admin
      .from("test_documents")
      .update({ status: "review_required" })
      .eq("id", documentId)
      .eq("user_id", userData.user.id);
    if (statusError) {
      console.error(
        "Extraction saved, but document status update failed:",
        statusError.message,
      );
    }
    return json({
      success: true,
      documentId,
      questionCount: questions.length,
      questions,
    });
  } catch (error) {
    const { error: markFailedError } = await admin
      .from("test_documents")
      .update({ status: "failed" })
      .eq("id", documentId)
      .eq("user_id", userData.user.id);
    if (markFailedError) {
      console.error("Could not mark document failed:", markFailedError.message);
    }
    const message =
      error instanceof Error ? error.message : "Extraction failed.";
    const code = errorCode(error);
    console.error(`Extraction failed during ${stage}:`, message, code ?? "");
    return json(
      {
        error: message,
        stage,
        ...(code ? { code } : {}),
      },
      500,
    );
  } finally {
    await Promise.all(
      openAiFileIds.map((fileId) => deleteOpenAIFile(openAiKey, fileId)),
    );
  }
});
