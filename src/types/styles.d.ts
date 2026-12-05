// CSS modules export a map from class names to generated class names.
declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}

// Plain CSS files are imported for their styles, without exporting a value.
declare module '*.css' {}
