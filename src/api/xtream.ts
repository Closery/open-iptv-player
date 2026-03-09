import { fetch } from "@tauri-apps/plugin-http";
import type {
  XtreamCredentials,
  XtreamAuthResponse,
  XtreamCategory,
  XtreamLiveChannel,
  XtreamVodItem,
  XtreamSeriesItem,
  XtreamSeriesInfo,
} from "@/types/xtream";

function buildBaseUrl(creds: XtreamCredentials): string {
  return creds.host.startsWith("http")
    ? creds.host
    : `http://${creds.host}:${creds.port}`;
}

function buildApiUrl(creds: XtreamCredentials, action?: string): string {
  const base = `${buildBaseUrl(creds)}/player_api.php?username=${creds.username}&password=${creds.password}`;
  return action ? `${base}&action=${action}` : base;
}

async function apiGet<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    method: "GET",
    connectTimeout: 10000,
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}

export async function login(
  creds: XtreamCredentials,
): Promise<XtreamAuthResponse> {
  const url = buildApiUrl(creds);
  const data = await apiGet<XtreamAuthResponse>(url);

  if (!data.user_info || data.user_info.auth !== 1) {
    throw new Error("Authentication failed");
  }

  return data;
}

export async function getLiveCategories(
  creds: XtreamCredentials,
): Promise<XtreamCategory[]> {
  return apiGet<XtreamCategory[]>(buildApiUrl(creds, "get_live_categories"));
}

export async function getLiveChannels(
  creds: XtreamCredentials,
  categoryId?: string,
): Promise<XtreamLiveChannel[]> {
  let url = buildApiUrl(creds, "get_live_streams");
  if (categoryId) url += `&category_id=${categoryId}`;
  return apiGet<XtreamLiveChannel[]>(url);
}

export async function getVodCategories(
  creds: XtreamCredentials,
): Promise<XtreamCategory[]> {
  return apiGet<XtreamCategory[]>(buildApiUrl(creds, "get_vod_categories"));
}

export async function getVodItems(
  creds: XtreamCredentials,
  categoryId?: string,
): Promise<XtreamVodItem[]> {
  let url = buildApiUrl(creds, "get_vod_streams");
  if (categoryId) url += `&category_id=${categoryId}`;
  return apiGet<XtreamVodItem[]>(url);
}

export async function getSeriesCategories(
  creds: XtreamCredentials,
): Promise<XtreamCategory[]> {
  return apiGet<XtreamCategory[]>(buildApiUrl(creds, "get_series_categories"));
}

export async function getSeriesList(
  creds: XtreamCredentials,
  categoryId?: string,
): Promise<XtreamSeriesItem[]> {
  let url = buildApiUrl(creds, "get_series");
  if (categoryId) url += `&category_id=${categoryId}`;
  return apiGet<XtreamSeriesItem[]>(url);
}

export async function getSeriesInfo(
  creds: XtreamCredentials,
  seriesId: number,
): Promise<XtreamSeriesInfo> {
  const url = buildApiUrl(creds, "get_series_info") + `&series_id=${seriesId}`;
  return apiGet<XtreamSeriesInfo>(url);
}

export function getLiveStreamUrl(
  creds: XtreamCredentials,
  streamId: number,
): string {
  return `${buildBaseUrl(creds)}/live/${creds.username}/${creds.password}/${streamId}.m3u8`;
}

export function getVodStreamUrl(
  creds: XtreamCredentials,
  streamId: number,
  extension: string,
): string {
  return `${buildBaseUrl(creds)}/movie/${creds.username}/${creds.password}/${streamId}.${extension}`;
}

export function getSeriesStreamUrl(
  creds: XtreamCredentials,
  streamId: string,
  extension: string,
): string {
  return `${buildBaseUrl(creds)}/series/${creds.username}/${creds.password}/${streamId}.${extension}`;
}
