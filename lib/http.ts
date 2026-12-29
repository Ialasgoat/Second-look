export const fail = (message: string, status = 400) => Response.json({ error: message }, { status });

export class UserError extends Error {}

/** Turns expected problems into clear messages and hides the rest. */
export async function guard(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof UserError) return fail(e.message);
    console.error(e);
    return fail("Something went wrong. Check the terminal for details.", 500);
  }
}
