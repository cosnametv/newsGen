/** Editor types for Supabase Edge Functions. Runtime is Deno. */
declare namespace Deno {
  namespace env {
    function get(key: string): string | undefined;
  }
  function serve(
    handler: (req: Request) => Response | Promise<Response>
  ): void;
}

declare module 'npm:@supabase/supabase-js@2.112.2' {
  export * from '@supabase/supabase-js';
}
