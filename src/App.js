import { useState, useEffect } from 'react';
import axios from 'axios';
import { ethers } from 'ethers';
import {
  MARKETPLACE_CONTRACT_ADDRESS,
  MARKETPLACE_CONTRACT_ABI,
  SIMPLE_TOKEN_CONTRACT_ADDRESS,
  SIMPLE_TOKEN_CONTRACT_ABI,
} from './contract';
import './App.css';
import React from "react";
import {
  Container,
  Typography,
  Button,
  TextField,
  Card,
  CardContent,
  CardMedia,
  Grid,
  Box,
} from "@mui/material";


function App() {
  const [walletAddress, setWalletAddress] = useState(null);
  const [Contractmarketplace, setContractmarketplace] = useState(null);
  const [ContractSimpleToken, setContractSimpleToken] = useState(null);
  const [nftName, setNftName] = useState('');
  const [nftMetadata, setNftMetadata] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [tokenId, setTokenId] = useState('');
  const [price, setPrice] = useState('');
  const [listings, setListings] = useState([]);
  const [loadingListings, setLoadingListings] = useState(false);
  const [mintedTokenIds, setMintedTokenIds] = useState([]);


  // ---------------- Wallet ----------------
  const connectWallet = async () => {
    if (window.ethereum) {
      try {
        const accounts = await window.ethereum.request({
          method: 'eth_requestAccounts',
        });
        setWalletAddress(accounts[0]);
        console.log('Wallet connected:', accounts[0]);

        const provider = new ethers.BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        const contractInstanceMarketPlace = new ethers.Contract(
          MARKETPLACE_CONTRACT_ADDRESS,
          MARKETPLACE_CONTRACT_ABI,
          signer
        );
        const contractInstanceSimpleToken = new ethers.Contract(
          SIMPLE_TOKEN_CONTRACT_ADDRESS,
          SIMPLE_TOKEN_CONTRACT_ABI,
          signer
        );
        setContractmarketplace(contractInstanceMarketPlace);
        setContractSimpleToken(contractInstanceSimpleToken);
      } catch (err) {
        console.error('Wallet connection error:', err);
      }
    } else {
      alert('Please install MetaMask.');
    }
  };

  const disconnectWallet = () => {
    setWalletAddress(null);
    setContractmarketplace(null);
    setContractSimpleToken(null);
  };

  // ---------------- Pinata Helpers ----------------
  const uploadToIPFS = async (file) => {
    if (file) {
      try {
        const formData = new FormData();
        formData.append('file', file);
        const response = await axios({
          method: 'POST',
          url: 'https://api.pinata.cloud/pinning/pinFileToIPFS',
          data: formData,
          headers: {
            pinata_api_key: 'b341d47a9ebdd021b4c1',
            pinata_secret_api_key:
              '67220169000a4d80070568157f331f8d725f14061598ca19e10b41176b83c324',
            'Content-Type': 'multipart/form-data',
          },
        });
        const CID = response.data.IpfsHash;
        return CID;
      } catch (error) {
        console.log('Unable to upload image to Pinata');
      }
    }
  };

  const pinJSONToIPFS = async (name, description, CID) => {
    try {
      const data = JSON.stringify({
        name: name,
        description: description,
        image: `https://gateway.pinata.cloud/ipfs/${CID}`,
      });
      const res = await fetch(
        'https://api.pinata.cloud/pinning/pinJSONToIPFS',
        {
          method: 'POST',
          headers: {
            'Content-type': 'application/json',
            Authorization: `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySW5mb3JtYXRpb24iOnsiaWQiOiI2NTNlOWJkNy05MTc1LTRlOGQtYTNkNi0zYjRlM2JlNGUxZjYiLCJlbWFpbCI6ImhhcHB5Ymlvc3RvY2tjb2RlMDcwNDBAZ21haWwuY29tIiwiZW1haWxfdmVyaWZpZWQiOnRydWUsInBpbl9wb2xpY3kiOnsicmVnaW9ucyI6W3siZGVzaXJlZFJlcGxpY2F0aW9uQ291bnQiOjEsImlkIjoiRlJBMSJ9LHsiZGVzaXJlZFJlcGxpY2F0aW9uQ291bnQiOjEsImlkIjoiTllDMSJ9XSwidmVyc2lvbiI6MX0sIm1mYV9lbmFibGVkIjpmYWxzZSwic3RhdHVzIjoiQUNUSVZFIn0sImF1dGhlbnRpY2F0aW9uVHlwZSI6InNjb3BlZEtleSIsInNjb3BlZEtleUtleSI6IjdhYmQxMWQzZDNhNDI3NjcyYjdjIiwic2NvcGVkS2V5U2VjcmV0IjoiMmJjZmM1NGZhNjRhMmQ0NDE4MDdjMDMwODM3YThkODQ4NzZlN2UwMTliZDczMjM4OWUzYjVmMzVjOTlmZTdiZSIsImV4cCI6MTc4MDY2MzY3MH0.UBtZf2buOGz6qKKUGK3gpoZbUdW-IsEB_Jx-gFeXQRA`,},
          body: data,
        }
      );
      const resData = await res.json();
      return resData.IpfsHash;
    } catch (error) {
      console.log(error);
    }
  };

  // ---------------- NFT Mint ----------------
// inside handleMint
const handleMint = async (e) => {
  e.preventDefault();
  if (!ContractSimpleToken) return alert('Contract not connected.');
  if (!nftName || !nftMetadata || !imageFile) return alert('Fill all fields.');

  const imageUrl = await uploadToIPFS(imageFile);
  if (!imageUrl) return alert('Image upload failed.');

  const metadataCID = await pinJSONToIPFS(nftName, nftMetadata, imageUrl);
  const metadataUrl = `https://gateway.pinata.cloud/ipfs/${metadataCID}`;

  try {
    const tx = await ContractSimpleToken.safeMint(metadataUrl);
    const receipt = await tx.wait();

    // Parse Transfer event to get tokenId
    const transferEvent = receipt.logs
      .map((log) => {
        try {
          return ContractSimpleToken.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((e) => e && e.name === "Transfer");

    if (transferEvent) {
      const mintedId = transferEvent.args.tokenId.toString();
      console.log("Minted Token ID:", mintedId);
      setTokenId(mintedId);   // store in state
      alert(`NFT Minted Successfully! Token ID: ${mintedId}`);
    }
  } catch (error) {
    console.error('Error minting NFT:', error);
    alert('Failed to mint NFT. Check console for details.');
  }
};


  // ---------------- List NFT ----------------
const handleListNFT = async () => {
  if (!Contractmarketplace) return alert("Contract not connected.");
  if (!tokenId || !price) return alert("Enter both Token ID and Price.");

  try {
    const tid = ethers.toBigInt(tokenId);   // use state tokenId
    const priceInWei = ethers.parseEther(String(price));
    if (priceInWei <= 0n) return alert("Price must be > 0");

    // Step 1: Approve marketplace
    const approveTx = await ContractSimpleToken.approve(
      Contractmarketplace.target,
      tid
    );
    await approveTx.wait();

    // Step 2: List NFT
    const tx = await Contractmarketplace.list(
      // ContractSimpleToken.target,
      tid,
      priceInWei
    );
    const receipt = await tx.wait();

    console.log("NFT listed:", receipt);
    alert(`✅ NFT listed successfully! Token ID: ${tokenId}`);
  } catch (error) {
    console.error("❌ Error listing NFT:", error);
    alert("Failed to list NFT. Check console for details.");
  }
};



  // ---------------- Fetch Listings ----------------
  const fetchListings = async () => {
    if (!Contractmarketplace || !ContractSimpleToken) return;

    try {
      setLoadingListings(true);
      const [tokenIds, allListings] = await Contractmarketplace.getListings();

      const listingsArray = await Promise.all(
        tokenIds.map(async (tid, i) => {
          const tokenIdBN = ethers.toBigInt(tid);
          const listing = allListings[i];

          if (listing.price === 0n) return null;

          let metadata = {};
          try {
            const tokenUri = await ContractSimpleToken.tokenURI(tokenIdBN);
            const res = await fetch(tokenUri);
            metadata = await res.json();
          } catch (err) {
            console.warn(`❌ Couldn't fetch metadata for tokenId ${tid}`, err);
          }

          return {
            tokenId: tokenIdBN.toString(),
            seller: listing.seller,
            price: ethers.formatEther(listing.price),
            metadata,
          };
        })
      );

      setListings(listingsArray.filter((l) => l !== null));
    } catch (error) {
      console.error('❌ Error fetching listings:', error);
    } finally {
      setLoadingListings(false);
    }
  };

  useEffect(() => {
    if (Contractmarketplace) {
      fetchListings();
    }
  }, [Contractmarketplace]);

  // ---------------- Buy NFT ----------------
  const handleBuyNFT = async (tokenId, price) => {
    if (!Contractmarketplace) return alert('Contract not connected.');

    try {
      const priceInWei = ethers.parseEther(price);
      const tx = await Contractmarketplace.buy(tokenId, {
        value: priceInWei,
      }); // ✅ new fn
      await tx.wait();

      alert(`✅ Successfully bought NFT #${tokenId}!`);
      fetchListings();
    } catch (error) {
      console.error('❌ Error buying NFT:', error);
      alert('Failed to buy NFT. Check console for details.');
    }
  };

  // ---------------- UI ----------------
 return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Typography variant="h6" align="center" gutterBottom>
        NFT Marketplace
      </Typography>

      {!walletAddress ? (
        <Box textAlign="center" mt={3}>
          <Button variant="contained" onClick={connectWallet}>
            Connect Wallet
          </Button>
        </Box>
      ) : (
        <>
          <Box display="flex" justifyContent="space-between" mb={3}>
            <Button variant="outlined" onClick={disconnectWallet}>
              Disconnect Wallet
            </Button>
            <Typography variant="body1">
              Connected Wallet:{" "}
              <strong>
                {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
              </strong>
            </Typography>
          </Box>

          {/* Mint Form */}
          <Card sx={{ mb: 4 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Mint NFT
              </Typography>
              <Box
                component="form"
                onSubmit={handleMint}
                display="flex"
                flexDirection="column"
                gap={2}
              >
                <TextField
                  label="NFT Name"
                  variant="outlined"
                  fullWidth
                  value={nftName}
                  onChange={(e) => setNftName(e.target.value)}
                />

                <TextField
                  label="Description"
                  variant="outlined"
                  fullWidth
                  multiline
                  minRows={3}
                  value={nftMetadata}
                  onChange={(e) => setNftMetadata(e.target.value)}
                />

                <Button variant="contained" component="label">
                  Upload Image
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => setImageFile(e.target.files[0])}
                  />
                </Button>

                {imageFile && (
                  <Typography variant="caption">
                    Selected: {imageFile.name}
                  </Typography>
                )}

                <Button type="submit" variant="contained" color="primary">
                  Mint NFT
                </Button>
              </Box>
            </CardContent>
          </Card>

          {/* Listing Form */}
          <Card sx={{ mb: 4 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                List NFT
              </Typography>
              <Box display="flex" flexDirection="column" gap={2}>
                <TextField
                  label="Token ID"
                  type="number"
                  variant="outlined"
                  fullWidth
                  value={tokenId}
                  onChange={(e) => setTokenId(e.target.value)}
                />
                <TextField
                  label="Price (in ETH)"
                  type="number"
                  variant="outlined"
                  fullWidth
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
                <Button variant="contained" onClick={handleListNFT}>
                  List NFT
                </Button>
              </Box>
            </CardContent>
          </Card>

          {/* Marketplace */}
          <Typography variant="h5" gutterBottom>
            Marketplace Listings
          </Typography>

          {loadingListings ? (
            <Typography>Loading listings...</Typography>
          ) : listings.length === 0 ? (
            <Typography>No NFTs listed yet.</Typography>
          ) : (
            <Grid container spacing={3}>
              {listings.map((item) => (
                <Grid item xs={12} sm={6} md={4} key={item.tokenId}>
                  <Card>
                    <CardMedia
                      component="img"
                      height="200"
                      image={item.metadata.image}
                      alt={item.metadata.name}
                    />
                    <CardContent>
                      <Typography variant="h6">
                        {item.metadata.name}
                      </Typography>
                      <Typography variant="body2" gutterBottom>
                        {item.metadata.description}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Token ID:</strong> {item.tokenId}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Price:</strong> {item.price} ETH
                      </Typography>
                      <Typography variant="body2">
                        <strong>Seller:</strong>{" "}
                        {item.seller.slice(0, 6)}...{item.seller.slice(-4)}
                      </Typography>
                      <Button
                        variant="contained"
                        color="secondary"
                        fullWidth
                        sx={{ mt: 2 }}
                        onClick={() =>
                          handleBuyNFT(item.tokenId, item.price)
                        }
                      >
                        Buy
                      </Button>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          )}
        </>
      )}
    </Container>
  );
}

export default App;
