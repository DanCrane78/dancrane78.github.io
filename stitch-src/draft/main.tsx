import { start } from "../shell/sdk";
import { App } from "./App";
import { watchKeyboard } from "./keyboard";
import { newerAtOnce } from "./newer";
start(<App />);

watchKeyboard();
newerAtOnce();
