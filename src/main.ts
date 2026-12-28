// SPDX-License-Identifier: GPL-3.0-or-later
import { mount } from "svelte";
import { catalogues, pickLanguage } from "./i18n/messages";
import "./styles/base.css";
import Placeholder from "./ui/Placeholder.svelte";

const target = document.getElementById("app");
if (!target) throw new Error("#app is missing from index.html");

const language = pickLanguage(navigator.languages);
const m = catalogues[language];
document.documentElement.lang = language;
document.title = m["app.title"];

mount(Placeholder, { target, props: { m } });
