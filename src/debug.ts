let debugTraceEnabled = false;

export const setDebugTraceEnabled = (value: boolean) => {
  debugTraceEnabled = !!value;
};

export const isDebugTraceEnabled = () => debugTraceEnabled;
