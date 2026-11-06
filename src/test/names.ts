/**
 * Matches an accessible name whose quoted content text sits in its own element (`Delete word "<bdi>cat</bdi>"?`):
 * jsdom pads such an element with spaces, a browser does not. Pass the name as a person reads it.
 */
export const quotedName =
  (expected: string) =>
  (name: string): boolean =>
    name.replace(/" ([^"]*) "/g, '"$1"') === expected
