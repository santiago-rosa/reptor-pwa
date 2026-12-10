import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

interface ExerciseCatalogRow {
  id: string;
  name: string;
  name_en: string | null;
  name_es: string | null;
  muscle_groups: string[] | null;
  equipment: string;
  category: string | null;
}

// Same slugs as MUSCLE_GROUP_OPTIONS / EQUIPMENT_OPTIONS in src/domain/entities/Exercise.ts
const MUSCLE_GROUP_SLUGS = [
  "chest", "back", "shoulders", "biceps", "triceps", "forearms", "traps", "core",
  "quadriceps", "hamstrings", "glutes", "adductors", "calves", "full_body",
];
const EQUIPMENT_SLUGS = [
  "barbell", "dumbbell", "machine", "cable", "smith_machine", "kettlebell", "band", "bodyweight", "other",
];

const ROUTINE_ITEM_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "exercises"],
  properties: {
    name: {
      type: "string",
      minLength: 1,
      description: "Routine or workout name (e.g., 'Upper Body Push').",
    },
    notes: {
      type: ["string", "null"],
      maxLength: 2000,
      description:
        "Optional coaching note for the whole routine, in the coach's language.",
    },
    exercises: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["sets"],
        allOf: [
          { anyOf: [{ required: ["exerciseId"] }, { required: ["exerciseName"] }] },
          { anyOf: [{ required: ["repsMin"] }, { required: ["durationSeconds"] }] },
        ],
        properties: {
          exerciseId: {
            type: "string",
            format: "uuid",
            description:
              "Exact UUID from the exercises[].id catalog returned by this endpoint.",
          },
          exerciseName: {
            type: "string",
            description:
              "Exercise name exactly as in exercises[].name or exercises[].name_es. Required when exerciseId is omitted.",
          },
          sets: {
            type: "integer",
            minimum: 1,
            description: "Number of working sets.",
          },
          repsMin: {
            type: "integer",
            minimum: 1,
            description:
              "Target reps (for a single target like 8 reps) or minimum reps (for a range like 8-12 reps).",
          },
          repsMax: {
            type: ["integer", "null"],
            minimum: 1,
            description:
              "Optional maximum reps for a rep range (must be >= repsMin). Omit or set to null for a single rep target.",
          },
          durationSeconds: {
            type: "integer",
            minimum: 1,
            maximum: 86400,
            description:
              "Timed work (P27.3): seconds per set, instead of repsMin (30″ = 30, 1 min = 60).",
          },
          superset: {
            type: ["string", "integer"],
            description:
              "Optional label shared by adjacent exercises done as one circuit, superset or giant set (e.g. 'A' or 1). Each one's sets = rounds.",
          },
          custom: {
            type: "object",
            additionalProperties: false,
            properties: {
              muscleGroup: { type: "string", enum: MUSCLE_GROUP_SLUGS },
              equipment: { type: "string", enum: EQUIPMENT_SLUGS },
            },
            description:
              "Only when no catalog exercise fits: exerciseName is the coach's own name, and the app creates it as the coach's custom exercise.",
          },
          notes: {
            type: ["string", "null"],
            maxLength: 2000,
            description:
              "Optional coach cue: load, progression, per side, machine plates, tempo, alternatives. Anything without its own field goes here.",
          },
        },
      },
    },
  },
};

const WORKOUT_IMPORT_JSON_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: "ReptorWorkoutImport",
  description:
    "Schema for importing a single workout routine or a list of routines into Reptor PWA.",
  oneOf: [
    ROUTINE_ITEM_SCHEMA,
    {
      type: "object",
      additionalProperties: false,
      required: ["routines"],
      properties: {
        routines: {
          type: "array",
          minItems: 1,
          items: ROUTINE_ITEM_SCHEMA,
        },
      },
    },
  ],
};

// Schema v2 (P27.1). Keep in step with src/domain/usecases/BuildAiImportPrompt.ts, the in-app prompt.
const AI_INSTRUCTIONS = [
  "Generate valid JSON for Reptor PWA using exercises from the provided `exercises` catalog.",
  "You may output either a single routine object (`{ name, exercises }`) or an object containing multiple routines (`{ routines: [...] }`), one per day.",
  "Use the exact `id` from `exercises` for `exerciseId`, or its exact `name` (or `name_es`) as `exerciseName`. If nothing fits, write the coach's own name as `exerciseName` and add `custom: { muscleGroup, equipment }` (slugs from the schema); the app creates it as the coach's own exercise.",
  "For a single rep target (e.g., 8 reps), set `repsMin: 8` and omit `repsMax` (or set `repsMax: null`).",
  "For a rep range (e.g., 8-12 reps), set `repsMin: 8` and `repsMax: 12` (where `repsMax >= repsMin`).",
  "A circuit, superset or giant set: give its adjacent exercises the same `superset` label and set each one's `sets` to the number of rounds.",
  "Never drop an instruction: load, progression, per side, machine plates, tempo, rest and alternatives go into the exercise's `notes` (at most 2000 characters).",
  "Timed work (30″, 1 min, planks): give `durationSeconds` instead of `repsMin`.",
  "Keep the coach's language for routine names and notes.",
  "Output raw JSON only (no markdown fences or extra commentary) when the user asks to import directly.",
].join(" ");

async function fetchAllExercises(
  supabaseUrl: string,
  supabaseKey: string,
): Promise<ExerciseCatalogRow[]> {
  const supabase = createClient(supabaseUrl, supabaseKey);
  const pageSize = 1000;
  const allRows: ExerciseCatalogRow[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("exercises")
      .select("id, name, name_en, name_es, muscle_groups, equipment, category")
      .order("name", { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`Failed to fetch exercises: ${error.message}`);
    }

    const batch = (data ?? []) as ExerciseCatalogRow[];
    allRows.push(...batch);

    if (batch.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  return allRows;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey =
    Deno.env.get("SUPABASE_ANON_KEY") ??
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY");

  if (!supabaseUrl || !supabaseKey) {
    return new Response(
      JSON.stringify({ error: "Missing Supabase environment configuration" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  try {
    const exercises = await fetchAllExercises(supabaseUrl, supabaseKey);
    const sampleFirst = exercises[0];
    const sampleSecond = exercises[1];

    const example = {
      name: "Sample Full Body A",
      exercises: [
        ...(sampleFirst
          ? [
              {
                exerciseId: sampleFirst.id,
                exerciseName: sampleFirst.name,
                sets: 3,
                repsMin: 8,
                repsMax: 12,
              },
            ]
          : []),
        ...(sampleSecond
          ? [
              {
                exerciseId: sampleSecond.id,
                exerciseName: sampleSecond.name,
                sets: 4,
                repsMin: 6,
                repsMax: null,
              },
            ]
          : []),
      ],
    };

    const url = new URL(req.url);
    const format = url.searchParams.get("format");

    if (format === "prompt") {
      const promptText = [
        "# Reptor PWA — AI Workout Routine Generator Prompt",
        "",
        "## Instructions",
        AI_INSTRUCTIONS,
        "",
        "## JSON Schema",
        "```json",
        JSON.stringify(WORKOUT_IMPORT_JSON_SCHEMA, null, 2),
        "```",
        "",
        "## Example Output",
        "```json",
        JSON.stringify(example, null, 2),
        "```",
        "",
        `## Exercise Catalog (${exercises.length} exercises)`,
        JSON.stringify(exercises),
      ].join("\n");

      return new Response(promptText, {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    const payload = {
      version: "2.0",
      generatedAt: new Date().toISOString(),
      instructions: AI_INSTRUCTIONS,
      schema: WORKOUT_IMPORT_JSON_SCHEMA,
      example,
      exerciseCount: exercises.length,
      exercises,
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
