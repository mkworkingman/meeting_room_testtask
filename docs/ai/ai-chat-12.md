 ▐▛███▛█   Claude Code v2.1.353
▝▜██████▀  Sonnet 5.5 · Claude Pro
 ▝▝   ▝▝   ~\projects\meeting_room_testtask

⚠ Your login expires in 3 days · run /login to renew

❯ /clear                                                                        

❯ If modal was selected with keyboard and was open with keyboard, when it's     
  closed the button still should be active with outline                         

● I'll start by finding the dialog and the New booking button.

  Searched for 1 pattern, read 4 files (ctrl+o to expand)

● Update(src\features\bookings\BookingsTable.test.tsx)
  ⎿  Added 11 lines
      47      expect(screen.queryByRole('dialog')).toBeNull()
      48    })
      49 
      50 +  it('returns focus to the New booking button when the dialog o
         +pened by keyboard is closed', async () => {                    
      51 +    const user = userEvent.setup()                             
      52 +    render(<BookingsTable date="2099-01-05" />)                
      53 +    await user.tab()                                           
      54 +    await user.keyboard('{Enter}')                             
      55 +    expect(screen.getByRole('dialog', { name: 'New booking' }))
         +.toBeTruthy()                                                  
      56 +    await user.keyboard('{Escape}')                            
      57 +    expect(screen.queryByRole('dialog')).toBeNull()            
      58 +    expect(document.activeElement).toBe(screen.getByRole('butto
         +n', { name: 'New booking' }))                                  
      59 +  })                                                           
      60 +                                                               
      61    it('sets data-slot, merges className last and spreads props o
          n the root', () => {
      62      render(<BookingsTable className="extra" data-testid="root"
          />)
      63      const root = screen.getByTestId('root')

  Ran 1 shell command (ctrl+o to expand)

● The test fails, so focus is lost on close. Before fixing, I'll check whether
  Radix restores focus asynchronously.

  Ran 1 shell command (ctrl+o to expand)

● Radix's modal dialog only restores focus to its own Trigger, and this dialog
  is controlled with no trigger. I'll check how BookingDialog is built.

  Read 1 file (ctrl+o to expand)

● I'm making BookingDialog restore focus to whatever element opened it, covering
  the edit and delete openers too. · summary

● Update(src\features\bookings\BookingDialog.tsx)
  ⎿  Added 14 lines, removed 1 line
      72    onDelete,
      73  }: BookingDialogProps) {
      74    const copy = COPY[mode]
      75 +  // The dialog is controlled and has no Radix Trigger, so Radi
         +x cannot restore focus on its own.                             
      76 +  const openerRef = React.useRef<HTMLElement | null>(null)     
      77    return (
      78      <Dialog open={open} onOpenChange={onOpenChange}>
      77 -      <DialogContent data-slot="booking-dialog" showCloseButton
         -={!isPending}>                                                 
      79 +      <DialogContent                                           
      80 +        data-slot="booking-dialog"                             
      81 +        showCloseButton={!isPending}                           
      82 +        onOpenAutoFocus={() => {                               
      83 +          openerRef.current =                                  
      84 +            document.activeElement instanceof HTMLElement ? doc
         +ument.activeElement : null                                     
      85 +        }}                                                     
      86 +        onCloseAutoFocus={(event) => {                         
      87 +          event.preventDefault()                               
      88 +          openerRef.current?.focus()                           
      89 +        }}                                                     
      90 +      >                                                        
      91          <DialogHeader>
      92            <DialogTitle>{copy.title}</DialogTitle>
      93            <DialogDescription>{copy.description}</DialogDescript
          ion>

  Ran 1 shell command (ctrl+o to expand)

● Closing the dialog now puts focus back on the "New booking" button. I checked
  this in jsdom only, not in a real browser, so please look at the outline
  yourself.

  Cause: Radix only restores focus to its own DialogTrigger. BookingDialog is
  controlled by state and has no trigger, so focus fell to <body> and the
  outline disappeared.

  Fix: In BookingDialog.tsx, the dialog remembers the focused element when it
  opens and refocuses it on close. It isn't tied to this button, so the later
  edit and delete openers get the same behavior. The restore is a programmatic
  focus() after a keyboard interaction, so the browser should show the outline
  again. If you open the dialog with the mouse, you still won't see a ring after
  closing it.

  Test: I added one to BookingsTable.test.tsx: Tab to the button, press Enter to
  open, press Escape to close, then check the button is focused. It failed
  before the fix.

  npm test (129 passed) and npx tsc -b pass. npm run lint shows one warning, in
  src/main.tsx: an import that isn't assigned to a variable
  (no-unassigned-import).

✻ Brewed for 1m 2s · done 1:03 PM

❯ add commit push                                                               

  Pushed to main (ctrl+o to expand)

● I committed the focus-restore fix and pushed it to main as 315459d. The commit
  contains BookingDialog.tsx and BookingsTable.test.tsx.

  Git printed line-ending warnings (LF will be replaced by CRLF) for both files.
  They're harmless.

✻ Worked for 6s · done 1:05 PM