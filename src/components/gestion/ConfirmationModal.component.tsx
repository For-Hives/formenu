import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, useDisclosure } from '@nextui-org/react'
import { forwardRef, useImperativeHandle } from 'react'

/** Commandes de la modale, par sa ref. */
export type CommandesConfirmation = { open: () => void; close: () => void }

const ConfirmationModal = forwardRef<CommandesConfirmation, { message: string; onConfirm: () => void }>(
	({ message, onConfirm }, ref) => {
		const { isOpen, onClose, onOpenChange, onOpen } = useDisclosure()

		useImperativeHandle(ref, () => ({
			open() {
				onOpen()
			},
			close() {
				onClose()
			},
		}))

		return (
			<Modal isOpen={isOpen} onClose={onClose} onOpenChange={onOpenChange} closeButton>
				<ModalContent>
					<ModalHeader>Confirmation</ModalHeader>
					<ModalBody>
						<p>{message}</p>
					</ModalBody>
					<ModalFooter>
						<Button
							auto
							flat
							// @ts-expect-error couleur de NextUI 1 recopiée de l'ancien admin (inconnue de NextUI 2), gardée pour le rendu
							color="error"
							onClick={onClose}
						>
							Annuler
						</Button>
						<Button
							color={'primary'}
							onClick={() => {
								onConfirm()
								onClose()
							}}
						>
							Confirmer
						</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>
		)
	}
)

ConfirmationModal.displayName = 'ConfirmationModal'

export default ConfirmationModal
