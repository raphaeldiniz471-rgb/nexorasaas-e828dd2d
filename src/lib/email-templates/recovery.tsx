import * as React from 'react'
import { Button, Heading, Text } from '@react-email/components'
import { BrandEmail, button, h1, muted, text } from './brand-shell'

interface RecoveryEmailProps {
  siteName: string
  confirmationUrl: string
}

export const RecoveryEmail = ({ siteName, confirmationUrl }: RecoveryEmailProps) => (
  <BrandEmail preview={`Redefinir sua senha na ${siteName}`}>
    <Heading style={h1}>Redefinir sua senha</Heading>
    <Text style={text}>
      Recebemos um pedido para redefinir a senha da sua conta na {siteName}. Clique no
      botão abaixo para escolher uma nova senha.
    </Text>
    <Button style={button} href={confirmationUrl}>
      Redefinir senha
    </Button>
    <Text style={muted}>
      Se não foi você, ignore este e-mail: sua senha permanece a mesma.
    </Text>
  </BrandEmail>
)

export default RecoveryEmail
