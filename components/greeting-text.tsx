"use client";

import { useSyncExternalStore } from "react";

function greetingForHour(hour: number): string {
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

// The time-of-day greeting has to come from the visitor's own clock, not
// the server's — the server previously computed this itself during SSR,
// which used the server's timezone instead of the member's. There's
// nothing to subscribe to (the greeting doesn't need to update live as
// time passes), so this only exists to give getServerSnapshot a safe,
// neutral value for the initial render before swapping in the real one
// once mounted in the browser.
function subscribe() {
  return () => {};
}
function getSnapshot(): string {
  return greetingForHour(new Date().getHours());
}
function getServerSnapshot(): string | null {
  return null;
}

export default function GreetingText({ firstName }: { firstName: string }) {
  const greeting = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return (
    <>
      {greeting ?? "Welcome back"}, {firstName}! 👋
    </>
  );
}
