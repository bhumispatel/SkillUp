// Module worker: runs learner Python with Pyodide (CPython compiled to WebAssembly).
// Each run gets a fresh namespace. The page terminates this worker if a run takes too long.
import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.7/full/pyodide.mjs";

const ready = loadPyodide().then((pyodide) => {
  self.postMessage({ type: "ready" });
  return pyodide;
});

self.onmessage = async (event) => {
  const { id, code } = event.data;
  const pyodide = await ready;
  let output = "";
  pyodide.setStdout({ batched: (line) => (output += `${line}\n`) });
  pyodide.setStderr({ batched: (line) => (output += `${line}\n`) });

  const globals = pyodide.globals.get("dict")();
  try {
    await pyodide.runPythonAsync(code, { globals });
    self.postMessage({ type: "result", id, ok: true, output });
  } catch (error) {
    self.postMessage({ type: "result", id, ok: false, output, error: String(error?.message ?? error) });
  } finally {
    globals.destroy();
  }
};
