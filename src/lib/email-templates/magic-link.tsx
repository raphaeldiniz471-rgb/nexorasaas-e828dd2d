import * as React from 'react'
import { Button, Heading, Text } from '@react-email/components'
import { BrandEmail, button, h1, muted, text } from './brand-shell'

interface MagicLinkEmailProps {
  siteName: string
  confirmationUrl: string
}

export const MagicLinkEmail = ({ siteName, confirmationUrl }: MagicLinkEmailProps) => (
  <BrandEmail preview={`Seu link de acesso à ${siteName}`}>
    <Heading style={h1}>Seu link de acesso</Heading>
    <Text style={text}>
      Clique no botão abaixo para entrar na {siteName}. Este link expira em pouco tempo.
    </Text>
    <Button style={button} href={confirmationUrl}>
      Entrar na Nexora
    </Button>
    <Text style={muted}>
      Se você não pediu este link, pode ignorar este e-mail com segurança.
    </Text>
  </BrandEmail>
)

export default MagicLinkEmail
