import { handleCreateStaff } from '../../server/authApi.ts';
import type { ApiRequest, ApiResponse } from '../../server/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  await handleCreateStaff(req, res);
}
