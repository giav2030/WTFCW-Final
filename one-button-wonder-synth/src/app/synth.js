"use client"; // run this component in the browser
import { useRef, useState } from "react";
import * as Tone from "tone";

const rand = (min,max) => Math.random() * (max - min) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function randomize(){
    return {
        harmonicity: rand(0.5, 4),
        modulationIndex: rand(1, 20),
        filterFreq: rand(300, 5000),
        delayFeedback: rand(0, 0.7),
        reverbWet: rand(0, 0.6),
        intervalA: pick(["4n", "8n", "8t"]),
        intervalB: pick(["8n", "16n", "16t"]),
        probabilityB: rand(0.3, 1),
    };
}

export default function Synth(){
    //to prevent instantiating new synths with each click and stack them
    const nodes = useRef(null); //holds the synth and effects between clicks
    const [settings, setSettings] = useState(null);

    async function handleClick() {
        await Tone.start();

        // build these only during the first click
        if(!nodes.current){
            //fx chain from speackers to backwards
            const reverb = new Tone.Reverb(2).toDestination();
            const delay = new Tone.FeedbackDelay("8n", 0.3).connect(reverb);
            const filter = new Tone.Filter(1000, "lowpass").connect(delay);
            
            //two synths
            const synthA = new Tone.FMSynth().connect(filter) //low layer
            const synthB = new Tone.AMSynth().connect(filter) //high layer
            synthB.volume.value = -8; //quieter so sits on top

            //loops
            const loopA = new Tone.Loop((time) => {
                synthA.triggerAttack(pick(bassNotes), "8n", time);
            }, "4n").start(0);
            const loopB = new Tone.Loop((time) => {
                synthA.triggerAttack(pick(highNotes), "16n", time);
            }, "8n").start("8n");

            nodes.current = { synthA, synthB, filter, delay, reverb, loopA, loopB };
        }

        const transport = Tone.getTransport(); // gets the transport
        if(transport.state !== "started") transport.start(); //checks if the state started before, prevent stackup

        const bassNotes = ["C2", "D#2", "G2"];
        const highNotes = ["C4", "D#4", "F4", "G4", "A#4", "C5"];

        const { synthA, synthB, filter, delay, reverb, loopA, loopB} = nodes.current;
        const s = randomize();

        //sound 
        synthA.set({harmonicity: s.harmonicity, modulationIndex: s.modulationIndex});
        synthB.set({harmonicity: s.harmonicity });
        filter.frequency.rampTo(s.filterFreq, 0.5);
        delay.feedback.rampTo(s.delayFeedback, 0.5);
        reverb.wet.rampTo(s.reverbWet, 0.5);

        //rhythm
        loopA.interval = s.intervalA;
        loopB.interval = s.intervalB;
        loopB.probablity = s.probabilityB;
        
        setSettings(s);
    }

    function handleStop(){
        Tone.getTransport().stop;
    }

    return (
        <div>
            <button onClick={handleClick}>run</button>
            <button onClick={handleStop}>stop</button>
            {/* {settings && } */}
        </div>
    );
}



