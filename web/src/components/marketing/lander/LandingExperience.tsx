"use client";

import { Ceremony } from "./Ceremony";
import { Close } from "./Close";
import { Hero } from "./Hero";
import { Intro } from "./Intro";
import { LayersPin } from "./LayersPin";
import { ModesPlay } from "./ModesPlay";
import { SaveStory } from "./SaveStory";
import { ScrollMeter } from "./ScrollMeter";
import { Ticker } from "./Ticker";

/**
 * Landing experience
 *
 * Intro is decorative and never gates the page. Phone gets the lander
 * immediately; desktop may play the insert beat on top.
 *
 * @returns home page
 */
export function LandingExperience() {
  return (
    <main>
      <Intro />
      <ScrollMeter />
      <Hero />
      <Ticker />
      <SaveStory />
      <LayersPin />
      <ModesPlay />
      <Ceremony />
      <Close />
    </main>
  );
}
