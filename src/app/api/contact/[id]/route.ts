import { adminRoute, ApiError, parseId, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { moveToTrash } from "@/lib/trash";
import { isMessageStatus } from "@/lib/validation";

type Params = { id: string };

export const PATCH = adminRoute<Params>(async ({ request, params }) => {
  const { status } = await readJson(request);
  if (!isMessageStatus(status)) {
    throw new ApiError(400, "Status pesan tidak dikenal.");
  }
  await prisma.contactMessage.update({
    where: { id: parseId(params.id) },
    data: { status },
  });
  return {};
});

export const DELETE = adminRoute<Params>(async ({ params, admin }) => {
  await moveToTrash("MESSAGE", parseId(params.id), admin.username);
  return {};
});
