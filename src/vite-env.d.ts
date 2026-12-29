/// <reference types="vite/client" />

interface ImportMetaEnv {
  // The site's TensorPass key, which adds "Sign in with TensorPass" to the connect window.
  readonly VITE_TENSORPASS_SITE_KEY?: string;
  // `in-page` answers the MCP requests inside the page, for a static host.
  readonly VITE_MCP?: 'in-page';
  // Development only: an OpenAI compatible server on this computer, such as http://127.0.0.1:8080/v1.
  readonly VITE_LOCAL_MODEL?: string;
  readonly VITE_LOCAL_MODEL_NAME?: string;
}
