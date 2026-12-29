interface WelcomeEmailProps {
  userFirstName: string;
  origin: string;
}

export default function WelcomeEmail({
  userFirstName,
  origin,
}: WelcomeEmailProps) {
  return (
    <html lang="en">
      <head>
        <title>Welcome to Pirlo</title>
      </head>
      <body
        style={{
          fontFamily: "Arial, sans-serif",
          background: "#f1f5f9",
          padding: 32,
        }}
      >
        <div
          style={{
            maxWidth: 560,
            margin: "auto",
            background: "white",
            padding: 32,
          }}
        >
          <h1>Welcome to Pirlo!</h1>
          <p>Hi {userFirstName},</p>
          <p>Thank you for joining!</p>
          <a
            style={{
              display: "inline-block",
              padding: "12px 20px",
              background: "#c2410c",
              color: "white",
              borderRadius: 6,
            }}
            href={origin}
          >
            Get started
          </a>
          <p style={{ color: "#64748b" }}>© {new Date().getFullYear()} Pirlo</p>
        </div>
      </body>
    </html>
  );
}
