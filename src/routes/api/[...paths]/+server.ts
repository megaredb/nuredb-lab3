import type { RequestHandler } from '@sveltejs/kit';
import { apiApp } from '$lib/server/api';

const handle: RequestHandler = ({ request }) => apiApp.fetch(request);

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
