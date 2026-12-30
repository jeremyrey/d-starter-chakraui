import { StoryblokComponent, storyblokEditable } from '@storyblok/react'
import { Box, Center, Text } from '@chakra-ui/react'
import propsToJson from '../hooks/propsToJson'
import { UseFileInputFormatting } from '../hooks/useFileInputFormatting.hook'
import React, { useState } from 'react'
import { useExtractInputsFormBloks } from '../hooks/useExtractInputsFromBloks.hook'

const Form = ({ blok }) => {
  const jsonParams = propsToJson(blok.props)
  // 'idle' | 'sending' | 'sent' | 'error' | 'limited'
  const [status, setStatus] = useState('idle')

  const blok_inputs = useExtractInputsFormBloks(blok.content)

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (status === 'sending') return
    setStatus('sending')

    const inputs = Object.entries(e.target)

    let message = 'Bonjour,\nVoici les détails du message :\n\n'
    let replyTo
    let file
    let fileInfo = {}
    blok_inputs.forEach(function (_value, i) {
      const jsonParams = propsToJson(blok_inputs[i].props)
      if (jsonParams.type == 'file') {
        file = inputs[i][1].files[0]
      } else if (jsonParams.type == 'checkbox') {
        message +=
          jsonParams.name_text +
          ' : ' +
          (inputs[i][1].checked ? 'Oui' : 'Non') +
          '\n'
      } else {
        message += jsonParams.name_text + ' : ' + inputs[i][1].value + '\n'
        if (jsonParams.type == 'email' && !replyTo) {
          replyTo = inputs[i][1].value.trim()
        }
      }
    })

    try {
      if (file) {
        fileInfo = await UseFileInputFormatting(file)
      }
      const res = await fetch('/api/sendgrid', {
        body: JSON.stringify({
          message: message,
          replyTo: replyTo,
          trap: e.target.elements.extra_details.value,
          ...fileInfo,
        }),
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      })
      if (res.ok) setStatus('sent')
      else setStatus(res.status === 429 ? 'limited' : 'error')
    } catch (error) {
      setStatus('error')
    }
  }

  return (
    <Box
      {...storyblokEditable(blok)}
      key={blok._uid}
      {...jsonParams}
      position="relative"
    >
      {(status === 'sending' || status === 'sent') && (
        <Center
          position="absolute"
          top="0"
          left="0"
          w="100%"
          h="100%"
          bg="hsl(0deg 0% 100% / 90%)"
          color="gray.800"
          zIndex="2"
          key="center_1234"
          role="status"
        >
          {status === 'sent' ? 'Votre message est envoyé' : 'Envoi en cours…'}
        </Center>
      )}
      <form onSubmit={handleSubmit} key="form_1234">
        {blok.content.map((_blok) => (
          <StoryblokComponent blok={_blok} key={_blok._uid} />
        ))}
        {/* Honeypot: hidden from people, filled in by bots. Keep it last, as
            handleSubmit matches the fields above by position. */}
        <Box
          aria-hidden="true"
          position="absolute"
          left="-10000px"
          w="1px"
          h="1px"
          overflow="hidden"
        >
          <label>
            Ne pas remplir
            <input
              type="text"
              name="extra_details"
              tabIndex={-1}
              autoComplete="off"
            />
          </label>
        </Box>
      </form>
      {(status === 'error' || status === 'limited') && (
        <Text role="alert" color="red.600" mt="15px">
          {status === 'limited'
            ? 'Vous avez envoyé trop de messages. Merci de réessayer dans 10 minutes.'
            : 'Votre message n’a pas pu être envoyé. Merci de réessayer dans quelques instants.'}
        </Text>
      )}
    </Box>
  )
}

export default Form
