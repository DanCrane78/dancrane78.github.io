import { start } from "../shell/sdk";
import { App } from "./App";
import { watchKeyboard } from "./keyboard";
start(<App />);

watchKeyboard();
