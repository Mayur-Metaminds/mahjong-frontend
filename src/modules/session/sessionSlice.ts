import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type PortalRole = "tenant" | "super_admin";

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthorizedStore {
  id: string;
  name: string;
  slug: string;
  organizationId: string;
}

export interface BrowserSession {
  tokens: SessionTokens;
  organizationId: string | null;
  storeId: string | null;
}

interface SessionState {
  tokens: SessionTokens | null;
  sessionId: string | null;
  platformPermissions: string[];
  authorizedStores: AuthorizedStore[];
  organizationId: string | null;
  storeId: string | null;
  portalRole: PortalRole;
  userEmail: string | null;
  restoration: "pending" | "failed" | null;
}

const initialState: SessionState = {
  tokens: null,
  sessionId: null,
  platformPermissions: [],
  authorizedStores: [],
  organizationId: null,
  storeId: null,
  portalRole: "tenant",
  userEmail: null,
  restoration: null,
};

const session = createSlice({
  name: "session",
  initialState,
  reducers: {
    signedIn: (
      _,
      action: PayloadAction<
        SessionTokens & {
          sessionId: string;
          portalRole?: PortalRole;
          userEmail?: string | null;
          platformPermissions: string[];
          authorizedStores: AuthorizedStore[];
          organizationId?: string | null;
          storeId?: string | null;
        }
      >,
    ): SessionState => ({
      ...initialState,
      sessionId: action.payload.sessionId,
      platformPermissions: action.payload.platformPermissions,
      authorizedStores: action.payload.authorizedStores,
      organizationId: action.payload.organizationId ?? null,
      storeId: action.payload.storeId ?? null,
      tokens: {
        accessToken: action.payload.accessToken,
        refreshToken: action.payload.refreshToken,
      },
      portalRole: action.payload.portalRole ?? "tenant",
      userEmail: action.payload.userEmail ?? null,
    }),
    restoreStarted: (
      _,
      action: PayloadAction<BrowserSession & { sessionId: string }>,
    ): SessionState => ({
      ...initialState,
      ...action.payload,
      restoration: "pending",
    }),
    restoreFailed: (state) => {
      state.restoration = "failed";
    },
    tokensRotated: (state, action: PayloadAction<SessionTokens>) => {
      state.tokens = action.payload;
    },
    signedOut: () => initialState,
    activateStore: (state, { payload }: PayloadAction<AuthorizedStore>) => {
      state.organizationId = payload.organizationId;
      state.storeId = payload.id;
    },
    refreshAuthorizedStores: (
      state,
      { payload }: PayloadAction<{ sessionId: string; stores: AuthorizedStore[] }>,
    ) => {
      if (state.sessionId === payload.sessionId) state.authorizedStores = payload.stores;
    },
  },
});

export const {
  signedIn,
  restoreStarted,
  restoreFailed,
  signedOut,
  tokensRotated,
  activateStore,
  refreshAuthorizedStores,
} = session.actions;
export const sessionReducer = session.reducer;
