/** Notification kinds a person can switch on or off, with how they're described. */
export const PREFERENCES = [
  { key: "invitations", label: "Family invitations", hint: "Someone invites you, or accepts your invitation." },
  { key: "new_recipes", label: "New recipes", hint: "Someone in your family circle shares a recipe." },
  { key: "likes", label: "Likes", hint: "Someone likes a recipe you shared." },
  { key: "comments", label: "Comments and replies", hint: "Questions and conversation on your recipes, and replies to you." },
  { key: "recreations", label: "“I made this”", hint: "Someone cooks one of your recipes." },
] as const;

export type Preference = (typeof PREFERENCES)[number]["key"];
export const PREFERENCE_KEYS = PREFERENCES.map((p) => p.key) as Preference[];
