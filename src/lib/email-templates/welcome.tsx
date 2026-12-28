import * as React from 'react'
import { Button, Heading, Text } from '@react-email/components'
import { BrandEmail, button, h1, muted, text } from './brand-shell'
import type { TemplateEntry } from './registry'

interface WelcomeEmailProps {
  name?: string
  appUrl?: string
}

export const WelcomeEmail = ({
  name = 'por aqui',
  appUrl = 'https://mynexora.org',
}: WelcomeEmailProps) => (
  <BrandEmail preview="Bem-vindo à Nexora — sua conta está pronta">
    <Heading style={h1}>Bem-vindo, {name}!</Heading>
    <Text style={text}>
      Sua conta na Nexora foi criada com sucesso. A partir de agora você tem acesso ao
      ecossistema completo: criação autônoma de projetos, análises inteligentes e o painel
      de controle da sua operação.
    </Text>
    <Button style={button} href={appUrl}>
      Acessar a Nexora
    </Button>
    <Text style={muted}>
      Se você não criou esta conta, pode ignorar este e-mail com segurança.
    </Text>
  </BrandEmail>
)

export default WelcomeEmail

export const template = {
  component: WelcomeEmail,
  subject: 'Bem-vindo à Nexora',
  displayName: 'Boas-vindas (nova conta)',
  previewData: { name: 'Raphael', appUrl: 'https://mynexora.org' },
} satisfies TemplateEntry
