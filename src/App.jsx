import './App.css'
import EditEntry from './EditEntry';
import EntryList from './EntryList'
import { Routes, Route } from "react-router";

// import { useEffect, useState } from 'react'

function App() {

  return (
    <>
      <Routes>
        <Route path="/" element={<EntryList />} />
        <Route path="/edit/:id" element={<EditEntry />} />
      </Routes>
    </>
  )
}

export default App
