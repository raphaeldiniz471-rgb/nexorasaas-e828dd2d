import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Text,
} from '@react-email/components'

import type { TemplateEntry } from './registry'

interface WelcomeEmailProps {
  name?: string
  appUrl?: string
}

export const WelcomeEmail = ({
  name = 'por aqui',
  appUrl = 'https://mynexora.org',
}: WelcomeEmailProps) => (
  <Html lang="pt-BR" dir="ltr">
    <Head />
    <Preview>Bem-vindo à Nexora — sua conta está pronta</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>NEXORA</Text>
        <Heading style={h1}>Bem-vindo, {name}!</Heading>
        <Text style={text}>
          Sua conta na Nexora foi criada com sucesso. A partir de agora você tem
          acesso ao ecossistema completo: criação autônoma de projetos, análises
          inteligentes e o painel de controle da sua operação.
        </Text>
        <Text style={text}>
          Desejamos uma excelente estadia — estamos aqui para transformar suas
          ideias em produtos reais.
        </Text>
        <Button style={button} href={appUrl}>
          Acessar a Nexora
        </Button>
        <Hr style={hr} />
        <Text style={footer}>
          Se você não criou esta conta, pode ignorar este e-mail com segurança.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default WelcomeEmail

export const template = {
  component: WelcomeEmail,
  subject: 'Bem-vindo à Nexora',
  displayName: 'Boas-vindas (nova conta)',
  previewData: { name: 'Raphael', appUrl: 'https://mynexora.org' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px 28px', maxWidth: '560px' }
const brand = {
  fontSize: '12px',
  letterSpacing: '4px',
  fontWeight: 'bold' as const,
  color: '#6d28d9',
  margin: '0 0 16px',
}
const h1 = {
  fontSize: '24px',
  fontWeight: 'bold' as const,
  color: '#0b0b12',
  margin: '0 0 18px',
}
const text = {
  fontSize: '14px',
  color: '#4b4d55',
  lineHeight: '1.6',
  margin: '0 0 18px',
}
const button = {
  backgroundColor: '#6d28d9',
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 'bold' as const,
  borderRadius: '10px',
  padding: '13px 22px',
  textDecoration: 'none',
}
const hr = { borderColor: '#ececf1', margin: '32px 0 16px' }
const footer = { fontSize: '12px', color: '#9a9aa5', margin: '0' }
