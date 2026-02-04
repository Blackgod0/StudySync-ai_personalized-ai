import { useState, useEffect, useRef, useCallback } from "react";

declare global {
  interface Window {
    loadPyodide: (config?: { indexURL?: string }) => Promise<PyodideInterface>;
  }
}

interface PyodideInterface {
  runPython: (code: string) => any;
  runPythonAsync: (code: string) => Promise<any>;
  loadPackage: (packages: string | string[]) => Promise<void>;
  globals: {
    get: (name: string) => any;
    set: (name: string, value: any) => void;
  };
}

interface UsePyodideReturn {
  pyodide: PyodideInterface | null;
  isLoading: boolean;
  isReady: boolean;
  error: string | null;
  runPython: (code: string) => Promise<{ result: any; error: string | null }>;
  loadPyodide: () => Promise<void>;
}

const PYODIDE_CDN = "https://cdn.jsdelivr.net/pyodide/v0.24.1/full/";

export function usePyodide(): UsePyodideReturn {
  const [pyodide, setPyodide] = useState<PyodideInterface | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scriptLoadedRef = useRef(false);
  const loadingRef = useRef(false);

  const loadPyodideScript = useCallback((): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (scriptLoadedRef.current || document.querySelector('script[src*="pyodide"]')) {
        resolve();
        return;
      }

      const script = document.createElement("script");
      script.src = `${PYODIDE_CDN}pyodide.js`;
      script.async = true;
      script.onload = () => {
        scriptLoadedRef.current = true;
        resolve();
      };
      script.onerror = () => reject(new Error("Failed to load Pyodide script"));
      document.head.appendChild(script);
    });
  }, []);

  const loadPyodideRuntime = useCallback(async () => {
    if (loadingRef.current || pyodide) return;
    
    loadingRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      await loadPyodideScript();

      // Wait for loadPyodide to be available
      let attempts = 0;
      while (!window.loadPyodide && attempts < 50) {
        await new Promise((r) => setTimeout(r, 100));
        attempts++;
      }

      if (!window.loadPyodide) {
        throw new Error("Pyodide failed to initialize");
      }

      const pyodideInstance = await window.loadPyodide({
        indexURL: PYODIDE_CDN,
      });

      setPyodide(pyodideInstance);
      setIsReady(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Pyodide");
    } finally {
      setIsLoading(false);
      loadingRef.current = false;
    }
  }, [loadPyodideScript, pyodide]);

  const runPython = useCallback(
    async (code: string): Promise<{ result: any; error: string | null }> => {
      if (!pyodide) {
        return { result: null, error: "Pyodide not loaded" };
      }

      try {
        // Capture stdout/stderr
        const captureCode = `
import sys
from io import StringIO

_stdout_capture = StringIO()
_stderr_capture = StringIO()
sys.stdout = _stdout_capture
sys.stderr = _stderr_capture

try:
${code.split('\n').map(line => '    ' + line).join('\n')}
except Exception as e:
    print(str(e), file=sys.stderr)

_output = _stdout_capture.getvalue()
_errors = _stderr_capture.getvalue()
sys.stdout = sys.__stdout__
sys.stderr = sys.__stderr__
(_output, _errors)
`;

        const [output, errors] = await pyodide.runPythonAsync(captureCode);
        
        if (errors && errors.trim()) {
          return { result: null, error: errors.trim() };
        }

        return { result: output.trim(), error: null };
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        // Clean up Python error messages
        const cleanError = errorMessage
          .replace(/Traceback \(most recent call last\):[\s\S]*?(?=\w+Error:)/g, '')
          .trim();
        return { result: null, error: cleanError || errorMessage };
      }
    },
    [pyodide]
  );

  return {
    pyodide,
    isLoading,
    isReady,
    error,
    runPython,
    loadPyodide: loadPyodideRuntime,
  };
}
