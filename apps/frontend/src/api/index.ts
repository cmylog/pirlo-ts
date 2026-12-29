import { API_URL } from "@/config/env";
import { apiContract } from "@pirlo/openapi/contracts";
import { useAuth } from "@clerk/clerk-react";
import { initClient, tsRestFetchApi } from "@ts-rest/core";

export const publicApi = initClient(apiContract, {
  baseUrl: API_URL,
  baseHeaders: {},
});
export function useApiClient() {
  const { getToken } = useAuth();
  return initClient(apiContract, {
    baseUrl: API_URL,
    baseHeaders: {},
    api: async (args) => {
      const token = await getToken();
      if (token) args.headers.authorization = `Bearer ${token}`;
      return tsRestFetchApi(args);
    },
  });
}
