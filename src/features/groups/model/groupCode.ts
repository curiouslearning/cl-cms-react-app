/** Why a text can't be a group's code (the API's rule), or null. */
export function codeProblem(code: string): string | null {
  const ok = code.length >= 3 && code.length <= 32 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code)
  return ok ? null : 'A code is 3 to 32 lower-case letters, digits and single hyphens, such as pilot-north.'
}
