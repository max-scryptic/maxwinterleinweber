// The sound choices a visitor makes with the two buttons, kept for next time.
const keys = { sound: "studio-sound", effects: "studio-effects" };

export function savedSwitch(name: keyof typeof keys) {
  try {
    return localStorage.getItem(keys[name]) !== "off";
  } catch {
    return true;
  }
}

export function saveSwitch(name: keyof typeof keys, on: boolean) {
  try {
    localStorage.setItem(keys[name], on ? "on" : "off");
  } catch {
    // Storage is switched off. The choice still holds for this visit.
  }
}
