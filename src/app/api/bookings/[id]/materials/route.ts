import { z } from "zod";
import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  confirmMaterialUpload,
  createMaterialUpload,
  listMaterials,
  toMaterialDto,
} from "@/server/services/materials-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Reading a 20 MB PDF back and scanning it can take a few seconds.
export const maxDuration = 60;

const bodySchema = z.discriminatedUnion("step", [
  z.object({
    step: z.literal("start"),
    fileName: z.string().min(1).max(200),
    contentType: z.string().max(200),
    size: z.number().int().positive(),
    attested: z.boolean(),
  }),
  z.object({
    step: z.literal("finish"),
    key: z.string().min(1).max(300),
    fileName: z.string().min(1).max(200),
    attested: z.boolean(),
  }),
]);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const user = await requireVerifiedUser();
    const result = await listMaterials(id, user);
    return jsonOk({
      canUpload: result.canUpload,
      materials: result.rows.map(toMaterialDto),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/** Two steps: "start" returns an upload ticket, "finish" checks and saves. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const user = await requireVerifiedUser();
    const rate = checkRateLimit(`materials:${user.id}`, 60, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "Too many uploads in a short time. Please wait a few minutes and try again.",
        429,
      );
    }

    const body = bodySchema.parse(await readJson(request));
    if (body.step === "start") {
      const ticket = await createMaterialUpload({
        bookingId: id,
        userId: user.id,
        fileName: body.fileName,
        contentType: body.contentType,
        size: body.size,
        attested: body.attested,
      });
      return jsonOk(ticket);
    }

    const material = await confirmMaterialUpload({
      bookingId: id,
      userId: user.id,
      key: body.key,
      fileName: body.fileName,
      attested: body.attested,
    });
    return jsonOk({ material: toMaterialDto(material) }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
