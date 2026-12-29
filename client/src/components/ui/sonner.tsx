import { Toaster as Sonner, type ToasterProps } from "sonner";

// الموقع بواجهة داكنة ثابتة، فلا حاجة لمكتبة تبديل المظهر
const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    theme="dark"
    className="toaster group"
    style={
      {
        "--normal-bg": "var(--popover)",
        "--normal-text": "var(--popover-foreground)",
        "--normal-border": "var(--border)",
      } as React.CSSProperties
    }
    {...props}
  />
);

export { Toaster };
