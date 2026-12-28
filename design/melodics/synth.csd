<CsoundSynthesizer>
<CsOptions>
-d -m0 -W -f
</CsOptions>
<CsInstruments>
sr = 96000
ksmps = 16
nchnls = 2
0dbfs = 1
giSine ftgen 0,0,16384,10,1
gaDL init 0
gaDR init 0
gaRL init 0
gaRR init 0
gkF[] init 4
gkOn[] init 4
gkAcc[] init 4
gkTr[] init 4
; A note for instr 10 or 11: p4 voice, p5 MIDI note, p6 accent 0-1, p7 1 to glide from the note before
instr 1
 iv = p4
 gkF[iv] init cpsmidinn(p5)
 if timeinstk() == 1 then
  gkF[iv] = cpsmidinn(p5)
  gkAcc[iv] = p6
  if p7 == 0 then
   gkTr[iv] = 1
  endif
 endif
 gkOn[iv] = 1
endin
; Two detuned oscillators and a sub into a ladder filter: p4 voice
instr 10
 iv = p4
 kon = gkOn[iv]
 ktr = gkTr[iv]
 gkOn[iv] = 0
 gkTr[iv] = 0
 kf portk gkF[iv], .018
 ka portk gkAcc[iv], .004
 kdr jspline .0016, .15, .5
 kdr2 jspline .0016, .12, .4
 kpw = .42 + .16*oscili:k(1,.11,giSine)
 a1 vco2 .34, kf*(1+kdr), 2, kpw
 a2 vco2 .34, kf*1.0045*(1+kdr2), 0
 a3 vco2 .30, kf*.5, 2, .5
 amix = a1+a2+a3
 kfe init 0
 kfe = ktr > 0 ? 1 : kfe*exp(-1/(kr*.19))
 kgt portk kon, (kon > .5 ? .0022 : .045)
 kslow = .5+.5*oscili:k(1,.043,giSine,.6)
 kcf = 210 + kf*1.3 + kslow*520 + kfe*(900+ka*3600)
 kcf limit kcf, 60, 15000
 acf interp kcf
 af moogladder2 tanh(amix*1.25), acf, .24+.16*ka
 agt interp kgt*(.50+.5*ka)
 aout = tanh(af*agt*1.5)*.55
 aout buthp aout, 32
 outs aout*.92, aout*.92
 gaDL += aout*.30
 gaRL += aout*.10
 gaRR += aout*.10
endin
; A saw into a diode ladder filter: p4 voice
instr 11
 iv = p4
 kon = gkOn[iv]
 ktr = gkTr[iv]
 gkOn[iv] = 0
 gkTr[iv] = 0
 kf portk gkF[iv], .024
 ka portk gkAcc[iv], .003
 asaw vco2 .7, kf
 kfe init 0
 kfe = ktr > 0 ? 1 : kfe*exp(-1/(kr*(ka > .5 ? .13 : .26)))
 kgt portk kon, (kon > .5 ? .0018 : .012)
 kslow = .5+.5*oscili:k(1,.035,giSine,.7)
 kcf = 210 + kslow*430 + kfe*(700+ka*2100)
 acf interp kcf
 af diode_ladder asaw, acf, 11.5+2.6*ka, 1, 1.3
 agt interp kgt*(.55+.45*ka)
 ax = tanh(af*agt*3.2)
 ax buthp ax, 40
 aout = ax*.5
 outs aout, aout
 gaDL += aout*.17
 gaRL += aout*.05
 gaRR += aout*.05
endin
; An FM pluck, one event per note: p5 MIDI note, p6 accent 0-1, p8 pan
instr 20
 icps = cpsmidinn(p5)
 ia = p6
 idec = 1.5
 xtratim idec
 aenv expsegr 1, .001, 1, .55, .28, 1.6, .02, idec, .0008
 aatt linseg 0, .0025, 1
 kidx expseg 1.5+2.6*ia, .10, .55+.5*ia, .9, .10, 3, .05
 kd jspline .0012, .2, .7
 am oscili kidx*icps*2, icps*2.003, giSine
 am2 oscili kidx*icps*.22, icps*7.01, giSine
 ac oscili 1, icps*(1+kd)+am+am2, giSine
 as oscili .35, icps*.5, giSine
 aout = (ac+as)*aenv*aatt*(.13+.12*ia)
 al, ar pan2 aout, p8
 outs al, ar
 gaDL += al*.30
 gaDR += ar*.30
 gaRL += al*.32
 gaRR += ar*.32
endin
; A ping-pong delay: p4 seconds, p5 feedback
instr 90
 it = p4
 kw = oscili:k(.0009,.31,giSine)+oscili:k(.0002,4.7,giSine)
 abl delayr 2.5
 atl deltap3 it+kw
 atl tone atl, 3200
 atl buthp atl, 180
 afb init 0
 delayw gaDL + afb*p5
 abr delayr 2.5
 atr deltap3 it+kw*.8
 atr tone atr, 3000
 delayw gaDR + atl
 afb = atr
 outs atl*.8, atr*.8
 gaRL += atl*.25
 gaRR += atr*.25
 gaDL = 0
 gaDR = 0
endin
; Reverb
instr 99
 aL, aR reverbsc gaRL, gaRR, .86, 6500, sr, .6
 aL buthp aL, 140
 aR buthp aR, 140
 outs aL*.75, aR*.75
 gaRL = 0
 gaRR = 0
endin
</CsInstruments>
<CsScore>
; render.js writes the notes here
</CsScore>
</CsoundSynthesizer>
