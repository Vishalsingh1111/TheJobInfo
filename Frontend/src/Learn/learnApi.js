import { baseUrl } from "../Baseurl";

export const learnApiBaseUrl = import.meta.env.VITE_LEARN_API_BASE_URL ||
    (import.meta.env.DEV ? "http://localhost:4002" : baseUrl);
