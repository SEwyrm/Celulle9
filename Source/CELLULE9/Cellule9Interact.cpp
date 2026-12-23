#include "Cellule9Game.h"
#include "C9Geometry.h"
#include "Components/BoxComponent.h"
#include "Components/SceneComponent.h"
#include "Components/TextRenderComponent.h"

ACellule9Door::ACellule9Door()
{
    PrimaryActorTick.bCanEverTick=true;
    PrimaryActorTick.bStartWithTickEnabled=false;
    Root=CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
    SetRootComponent(Root);
    Leaves[0]=CreateDefaultSubobject<UBoxComponent>(TEXT("Left"));
    Leaves[1]=CreateDefaultSubobject<UBoxComponent>(TEXT("Right"));
    for (int32 I=0; I<2; ++I)
    {
        Leaves[I]->SetupAttachment(Root);
        Leaves[I]->SetBoxExtent(FVector(8,25,112));
        Leaves[I]->SetCollisionProfileName(TEXT("BlockAll"));
        Leaves[I]->SetRelativeLocation(FVector(0,I ? 25 : -25,112));
    }
}

void ACellule9Door::BeginPlay()
{
    Super::BeginPlay();
    for (int32 I=0; I<2; ++I)
    {
        auto* Mesh=NewObject<UProceduralMeshComponent>(this);
        Mesh->SetupAttachment(Leaves[I]);
        Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Mesh->SetCastShadow(false);
        Mesh->RegisterComponent();
        FC9Geometry B,L;
        B.Box(FVector::ZeroVector,FVector(15,49,224),C9Art::Enamel(),4);
        for (float S : {-1.f,1.f})
        {
            B.Box(FVector(S*8,0,31),FVector(3,36,99),C9Art::Metal(),2);
            B.Box(FVector(S*9,0,45),FVector(3,28,67),C9Art::Glass(),3);
            L.Box(FVector(S*10,0,-59),FVector(3,28,4),C9Art::Amber(),1);
        }
        B.Apply(Mesh,0); Mesh->SetMaterial(0,C9Art::Surface());
        L.Apply(Mesh,1); Mesh->SetMaterial(1,C9Art::Glow());
    }
}

void ACellule9Door::Unlock()
{
    bOpening=true;
    SetActorTickEnabled(true);
}
void ACellule9Door::Tick(float Dt)
{
    Super::Tick(Dt);
    if (!bOpening) return;
    OpenAmount=FMath::Min(1.f,OpenAmount+Dt*.55f);
    const float Smooth=FMath::SmoothStep(0.f,1.f,OpenAmount);
    for (int32 I=0; I<2; ++I)
    {
        Leaves[I]->SetRelativeLocation(FVector(0,(I ? 1.f : -1.f)*(25.f+55.f*Smooth),112));
        if (OpenAmount>.94f) Leaves[I]->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    }
    if (OpenAmount>=1.f) SetActorTickEnabled(false);
}

ACellule9Terminal::ACellule9Terminal()
{
    HitBox=CreateDefaultSubobject<UBoxComponent>(TEXT("Terminal"));
    SetRootComponent(HitBox);
    HitBox->SetBoxExtent(FVector(24,12,32));
    HitBox->SetCollisionProfileName(TEXT("BlockAll"));
    Mesh=CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Art"));
    Mesh->SetupAttachment(HitBox);
    Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Mesh->SetCastShadow(false);
}

void ACellule9Terminal::Setup(int32 InStage, ACellule9World* InWorld, int32 InRelay)
{
    Stage=InStage;
    Relay=InRelay;
    Director=InWorld;
    FC9Geometry B,L;
    B.Box(FVector::ZeroVector,FVector(47,22,63),C9Art::Metal(),5);
    B.Box(FVector(0,11,7),FVector(40,5,39),C9Art::Rubber(),3);
    B.Box(FVector(0,14,9),FVector(34,3,31),C9Art::Glass(),2);
    for (int32 I=0; I<4; ++I)
        L.Box(FVector(-11+I*7,16,14-I*5),FVector(18-I*3,2,2),C9Art::Tube(),.6f);
    for (float X : {-12.f,0.f,12.f})
    {
        B.Box(FVector(X,13,-21),FVector(9,5,8),C9Art::Enamel(),2);
        L.Box(FVector(X,16,-21),FVector(5,2,4),C9Art::Amber(),1);
    }
    B.Apply(Mesh,0); Mesh->SetMaterial(0,C9Art::Surface());
    L.Apply(Mesh,1); Mesh->SetMaterial(1,C9Art::Glow());
    auto* Label=NewObject<UTextRenderComponent>(this);
    Label->SetupAttachment(HitBox);
    Label->SetRelativeLocation(FVector(0,12,40));
    Label->SetRelativeRotation(FRotator(0,90,0));
    Label->SetText(FText::FromString(Relay>=0 ?
        FString::Printf(TEXT("RELAIS %02d"),Relay+1) :
        FString::Printf(TEXT("PROTOCOLE %02d"),Stage+1)));
    Label->SetWorldSize(9);
    Label->SetHorizontalAlignment(EHTA_Center);
    Label->SetTextRenderColor(C9Art::Ivory().ToFColor(true));
    Label->RegisterComponent();
}
void ACellule9Terminal::Interact()
{
    if (!Director.IsValid()) return;
    if (Relay>=0) Director->ActivateRelay(Relay);
    else Director->Activate(Stage);
}
FString ACellule9Terminal::Prompt() const
{
    if (!Director.IsValid() || Director->CurrentStage()!=Stage) return TEXT("Terminal indisponible");
    if (Relay>=0) return Director->RelayActive(Relay) ? TEXT("Relais actif") : TEXT("Activer le relais");
    if (!Director->Ready(Stage)) return TEXT("Relais à activer");
    return TEXT("Valider le protocole");
}
