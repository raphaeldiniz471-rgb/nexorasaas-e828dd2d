import * as React from 'react'
import {
  Body,
  Container,
  Head,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from '@react-email/components'

const LOGO_URL = 'https://mynexora.org/brand/nexora-email-logo.png'

/** Moldura oficial Nexora para os e-mails de autenticação. */
export const BrandEmail = ({
  preview,
  children,
}: {
  preview: string
  children: React.ReactNode
}) => (
  <Html lang="pt-BR" dir="ltr">
    <Head>
      <meta name="color-scheme" content="dark light" />
      <meta name="supported-color-schemes" content="dark light" />
    </Head>
    <Preview>{preview}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Img src={LOGO_URL} width="200" alt="Nexora" style={logo} />
        </Section>
        <Section style={content}>{children}</Section>
        <Section style={footerBox}>
          <Text style={footer}>mynexora.org · nexora@mynexora.org</Text>
          <Text style={footer}>
            &copy; {new Date().getFullYear()} Nexora. Todos os direitos reservados.
          </Text>
          <Text style={footerSmall}>
            Este é um e-mail automático. Por favor, não responda diretamente.
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const h1 = {
  fontSize: '26px',
  lineHeight: '34px',
  fontWeight: 800 as const,
  letterSpacing: '-0.4px',
  color: '#ffffff',
  margin: '0 0 16px',
}
export const text = {
  fontSize: '15px',
  lineHeight: '24px',
  color: '#b5b5b5',
  margin: '0 0 22px',
}
export const button = {
  display: 'inline-block',
  backgroundColor: '#ffffff',
  color: '#000000',
  fontSize: '14px',
  fontWeight: 700 as const,
  borderRadius: '10px',
  padding: '14px 26px',
  textDecoration: 'none',
}
export const code = {
  fontFamily: 'Courier, monospace',
  fontSize: '24px',
  fontWeight: 700 as const,
  letterSpacing: '4px',
  color: '#ffffff',
  margin: '0 0 22px',
}
export const muted = { fontSize: '12px', lineHeight: '18px', color: '#777777', margin: '24px 0 0' }

const main = {
  backgroundColor: '#0a0a0a',
  fontFamily: 'Arial, Helvetica, sans-serif',
  margin: 0,
  padding: '32px 0',
}
const container = {
  maxWidth: '600px',
  backgroundColor: '#111111',
  border: '1px solid #242424',
  borderRadius: '20px',
  borderTop: '4px solid #ffffff',
  margin: '0 auto',
  overflow: 'hidden' as const,
}
const header = { padding: '30px 30px 12px', textAlign: 'center' as const }
const logo = { display: 'block', margin: '0 auto', maxWidth: '70%', height: 'auto' }
const content = { padding: '16px 36px 34px' }
const footerBox = { padding: '22px 36px', borderTop: '1px solid #242424' }
const footer = { fontSize: '12px', color: '#777777', textAlign: 'center' as const, margin: '0 0 6px' }
const footerSmall = {
  fontSize: '11px',
  color: '#555555',
  textAlign: 'center' as const,
  margin: 0,
}
